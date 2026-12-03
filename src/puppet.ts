import * as PUPPET from '@juzi/wechaty-puppet'
import { PremiumOnlineAppointmentCardListRequest, PremiumOnlineAppointmentCardListResponse, PremiumOnlineAppointmentCardSendPayload, WxxdOrderDeliverySendRequest, WxxdOrderGenAfterSaleOrderRequest } from '@juzi/wechaty-puppet/dist/esm/src/schemas/mod.js'
import { FileBox, FileBoxInterface, FileBoxType } from 'file-box'

import type { ContactListResponse, RoomAddV2Response, RoomDelV2Response, RoomMemberV2Response } from './dto.js'
import { MqCommandType, type MqRequest } from './model/mq.js'
import { MqCommandTimeoutError, MqManager } from './mq/mq-manager.js'
import { stringifyFileBox, toSerializableFileBox } from './util/file.js'

export type PuppetRabbitOptions = PUPPET.PuppetOptions & {
  mqUri: string
  exchangeBaseName: string
  token: string
  // Enable only when the call-center handles both V2 commands.
  roomMemberV2?: boolean
}

type RoomMemberV2Command = MqCommandType.roomAddV2 | MqCommandType.roomDelV2

const PRE = 'PuppetRabbit'

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown): boolean => typeof item === 'string')
}

function assertRoomMemberV2Response(
  commandType: RoomMemberV2Command,
  response: unknown,
): asserts response is RoomMemberV2Response {
  if (
    typeof response !== 'object' || response === null
    || !('successList' in response) || !isStringArray(response.successList)
    || !('failList' in response) || !isStringArray(response.failList)
    || !('failReasonList' in response) || !isStringArray(response.failReasonList)
  ) {
    throw new Error(`Invalid ${commandType} response: successList, failList and failReasonList must be string arrays`)
  }
  if (response.failList.length !== response.failReasonList.length) {
    throw new Error(`Invalid ${commandType} response: failList and failReasonList must have the same length`)
  }
}

async function sendRoomMemberV2Command<T extends RoomMemberV2Command>(
  mqManager: MqManager,
  command: MqRequest<T>,
): Promise<RoomMemberV2Response> {
  let response: unknown
  try {
    response = await mqManager.sendMqCommand(command)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown MQ error'
    // Wechaty treats these messages as permission to retry with V1.
    const reason = message
      .replaceAll('is not a function', 'is not callable')
      .replaceAll('The server does not implement the method', 'Unsupported server method')
    throw new Error(`${command.commandType} MQ command failed: ${reason}`, { cause: error })
  }
  assertRoomMemberV2Response(command.commandType, response)
  return response
}

class PuppetRabbit extends PUPPET.Puppet {
  private readonly mqManager: MqManager

  private heartbeatTimer: NodeJS.Timer | undefined

  constructor(public override options: PuppetRabbitOptions) {
    super(options)
    if (!options.mqUri || !options.token) {
      throw new Error(`PuppetRabbit need mqUri and token`)
    }
    this.mqManager = new MqManager(this.log)
    this.initEvents()
  }

  override name() {
    return 'wechaty-puppet-rabbit'
  }

  override version() {
    return '0.0.0'
  }

  override async onStart(): Promise<void> {
    this.log.verbose(PRE, 'onStart()')
    await this.mqManager.init({
      token: this.options.token,
      mqUri: this.options.mqUri,
      exchangeBaseName: this.options.exchangeBaseName,
    })

    try {
      await this.mqManager.sendMqCommand({
        commandType: MqCommandType.start,
        data: {},
      })
    } catch (error: unknown) {
      if (!(error instanceof MqCommandTimeoutError)) {
        throw error
      }
      this.log.warn(PRE, `${error.message}; keeping the consumer active for a later login event`)
    }

    this.startHeartbeat()
  }

  override async onStop(): Promise<void> {
    this.log.verbose(PRE, 'onStop()')
    await this.mqManager.destroy()
    this.stopHeartbeat()
  }

  startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeatTimer = setInterval(async () => {
      try {
        await this.ding('heartbeat')
      } catch (error: unknown) {
        this.log.warn(PRE, `Heartbeat failed: ${error}`)
      }
    }, 30 * 1000)
  }

  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = undefined
    }
  }

  // base

  override async ding(msg: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.ding,
      data: {
        data: msg,
      }
    })
  }

  override async dirtyPayload(type: PUPPET.types.Dirty, id: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.dirtyPayload,
      data: {
        type,
        id,
      },
    })
  }

  // contact

  override async contactList() {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.contactList,
      data: {},
    }) as ContactListResponse
    return data.contactIds
  }

  override async contactRawPayload(
    id: string,
  ): Promise<PUPPET.payloads.Contact> {
    // TODO: add local cache

    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.contactPayload,
      data: {
        contactId: id,
      },
    })
    return data.payload
  }

  override async contactRawPayloadParser(
    payload: PUPPET.payloads.Contact,
  ): Promise<PUPPET.payloads.Contact> {
    return payload
  }

  override async contactPayloadModify(contactId: string, payload: Partial<PUPPET.payloads.Contact>): Promise<void> {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.contactPayloadModify,
      data: {
        contactId,
        payload,
      },
    })
  }

  override async contactAvatar(contactId: string, fileBox?: FileBoxInterface) {
    if (fileBox) {
      throw new Error('not supported')
    }
    const contactPayload = await this.contactPayload(contactId)
    return FileBox.fromUrl(contactPayload.avatar) as any
  }

  // message

  override async conversationReadMark(conversationId: string, hasRead?: boolean) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.conversationReadMark,
      data: {
        conversationId,
        hasRead,
      },
    })
    return response.hasRead
  }

  override async endConversation(conversationId: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.endConversation,
      data: {
        conversationId,
      },
    })
  }

  // message send

  override async messageSendText(conversationId: string, text: string, option?: PUPPET.types.MessageSendTextOptions) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendText,
      data: {
        conversationId,
        text,
        option,
      },
    })
    return response.messageId
  }

  override async messageSendFile(conversationId: string, file: FileBoxInterface) {
    const fileboxStr = stringifyFileBox(file)
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendFile,
      data: {
        conversationId,
        fileFilebox: fileboxStr,
      },
    })
    return response.messageId
  }

  override async messageSendEmail(conversationId: string, email: PUPPET.payloads.Email) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendEmail,
      data: {
        conversationId,
        email: await this.serializeEmailForSend(email),
      },
    })
    return response.messageId
  }

  private async serializeEmailForSend(email: PUPPET.payloads.Email): Promise<PUPPET.payloads.Email> {
    if (!email.attachments?.length) {
      return email
    }
    const attachments = await Promise.all(
      email.attachments.map(async (attachment) => {
        if (!attachment.fileBox) {
          return attachment
        }
        return {
          ...attachment,
          fileBox: await toSerializableFileBox(attachment.fileBox),
        }
      }),
    )
    return {
      ...email,
      attachments,
    }
  }

  override async messageSendMiniProgram(conversationId: string, miniProgram: PUPPET.payloads.MiniProgram) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendMiniProgram,
      data: {
        conversationId,
        miniProgram,
      },
    })
    return response.messageId
  }

  override async messageSendUrl(conversationId: string, url: PUPPET.payloads.UrlLink) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendUrl,
      data: {
        conversationId,
        url,
      },
    })
    return response.messageId
  }

  override async messageSendLocation(conversationId: string, location: PUPPET.payloads.Location) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendLocation,
      data: {
        conversationId,
        location,
      },
    })
    return response.messageId
  }

  override async messageSendChannel(conversationId: string, channel: PUPPET.payloads.Channel) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendChannel,
      data: {
        conversationId,
        channel,
      },
    })
    return response.messageId
  }

  override async messageSendContact(conversationId: string, contactId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendContact,
      data: {
        conversationId,
        contactId,
      },
    })
    return response.messageId
  }


  override async messageSendConsultCard(conversationId: string, consultCard: PUPPET.payloads.ConsultCard) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendConsultCard,
      data: {
        conversationId,
        consultCard,
      },
    })
    return response.messageId
  }


  override async listConsultCards(query: any): Promise<any> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.listConsultCards,
      data: query,
    })
    return data
  }

  override async messageConsultCard(messageId: string) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageConsultCard,
      data: {
        messageId,
      },
    })
    return data.consultCard as any
  }

  override async messageQuestionList(messageId: string): Promise<PUPPET.payloads.QuestionList> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageQuestionList,
      data: {
        messageId,
      },
    })
    return data.questionList
  }

  override async messageSendPremiumOnlineAppointmentCard(conversationId: string, premiumOnlineAppointmentCardSendPayload: PremiumOnlineAppointmentCardSendPayload) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendPremiumOnlineAppointmentCard,
      data: {
        conversationId,
        cardType: premiumOnlineAppointmentCardSendPayload.cardType,
        componentId: premiumOnlineAppointmentCardSendPayload.componentId,
      },
    })
    return response.messageId
  }

  override async messageSendPost(conversationId: string, post: PUPPET.payloads.Post) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendPost,
      data: {
        conversationId,
        post,
      },
    })
    return response.messageId
  }

  override async listPremiumOnlineAppointmentCards(query: PremiumOnlineAppointmentCardListRequest): Promise<PremiumOnlineAppointmentCardListResponse> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.listPremiumOnlineAppointmentCards,
      data: query,
    })
    return data
  }

  override async messagePremiumOnlineAppointmentCard(messageId: string): Promise<PUPPET.payloads.PremiumOnlineAppointmentCard> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messagePremiumOnlineAppointmentCard,
      data: {
        messageId,
      },
    })
    return data.premiumOnlineAppointmentCard
  }

  override async messageSendDouyinOneClickPhoneCollection(conversationId: string, douyinOneClickPhoneCollection: {}) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendDouyinOneClickPhoneCollection,
      data: {
        conversationId,
        douyinOneClickPhoneCollection,
      },
    })
    return response.messageId
  }

  override async messageRecall(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageRecall,
      data: {
        messageId,
      },
    })
    return response.result
  }

  override async messageForward(conversationId: string, messageId: string | string[]): Promise<string | void> {
    const messageIds = Array.isArray(messageId) ? messageId : [messageId]
    let lastMessageId: string | undefined
    for (const id of messageIds) {
      const response = await this.mqManager.sendMqCommand({
        commandType: MqCommandType.messageForward,
        data: {
          conversationId,
          messageId: id,
        },
      })
      lastMessageId = response.messageId
    }
    return lastMessageId
  }

  override async messageSendWxxdProduct(conversationId: string, productId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendWxxdProduct,
      data: {
        conversationId,
        productId,
      },
    })
    return response.messageId
  }

  override async messageSendWxxdOrder(conversationId: string, orderId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageSendWxxdOrder,
      data: {
        conversationId,
        orderId,
      },
    })
    return response.messageId
  }

  // message payload


  override async messageRawPayload(
    id: string,
  ): Promise<PUPPET.payloads.Message> {
    // TODO: add local cache

    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messagePayload,
      data: {
        messageId: id,
      },
    })
    return data.payload
  }

  override async messageRawPayloadParser(
    payload: PUPPET.payloads.Message,
  ): Promise<PUPPET.payloads.Message> {
    return payload
  }
  

  override async messageImage(messageId: string, imageType: PUPPET.types.Image) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageImage,
      data: {
        messageId,
        imageType,
      },
    })
    return FileBox.fromJSON(response.imageFilebox)
  }

  override async messageFile(messageId: string, index?: number) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageFile,
      data: {
        messageId,
        index,
      },
    })
    return FileBox.fromJSON(response.fileFilebox)
  }

  override async messageEmail(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageEmail,
      data: {
        messageId,
      },
    })
    return response.email
  }

  override async messageUrl(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageUrl,
      data: {
        messageId,
      },
    })
    return response.urlLink
  }

  override async messageLocation(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageLocation,
      data: {
        messageId,
      },
    })
    return response.location
  }

  override async messageContact(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageContact,
      data: {
        messageId,
      },
    })
    return response.contactId
  }

  override async messageMiniProgram(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageMiniProgram,
      data: {
        messageId,
      },
    })
    return response.miniProgram
  }

  override async messageChatHistory(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageChatHistory,
      data: {
        messageId,
      },
    })
    return response.history
  }

  override async messageWxxdProduct(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageWxxdProduct,
      data: {
        messageId,
      },
    })
    return response.product
  }

  override async messageWxxdOrder(messageId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.messageWxxdOrder,
      data: {
        messageId,
      },
    })
    return response.order
  }

  // friendship

  override async friendshipRawPayload(friendshipId: string) {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.friendshipPayload,
      data: {
        friendshipId,
      },
    })
    return response.payload
  }

  override async friendshipRawPayloadParser(
    payload: PUPPET.payloads.Friendship,
  ): Promise<PUPPET.payloads.Friendship> {
    return payload
  }

  override async friendshipSearchHandle(handle: string, _type?: PUPPET.types.Contact): Promise<string | null> {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.friendshipSearchHandle,
      data: {
        handle,
      },
    })
    return response.contactId ?? null
  }

  override async friendshipSearchPhone(phone: string, type?: PUPPET.types.Contact): Promise<string | null> {
    const response = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.friendshipSearchPhone,
      data: {
        phone,
        type,
      },
    })
    return response.contactId ?? null
  }

  override async friendshipAdd(contactId: string, option?: PUPPET.types.FriendshipAddOptions): Promise<void> {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.friendshipAdd,
      data: {
        contactId,
        option,
      },
    })
  }

  override async friendshipAccept(friendshipId: string): Promise<void> {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.friendshipAccept,
      data: {
        friendshipId,
      },
    })
  }

  // room

  override async roomAdd (roomId: string, contactId: string | string[], inviteOnly?: boolean, quoteIds?: string[]) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomAdd,
      data: {
        roomId,
        contactId,
        inviteOnly,
        quoteIds,
      }
    })
  }

  override async roomAddV2(
    roomId: string,
    contactIds: string[],
    inviteOnly?: boolean,
    quoteIds?: string[],
  ): Promise<RoomAddV2Response> {
    if (this.options.roomMemberV2 !== true) {
      throw new Error('roomAddV2 is not a function')
    }
    return sendRoomMemberV2Command(this.mqManager, {
      commandType: MqCommandType.roomAddV2,
      data: { roomId, contactIds, inviteOnly, quoteIds },
    })
  }

  override async roomAvatar(roomId: string, fileBox?: FileBoxInterface) {
    if (fileBox?.type !== FileBoxType.Url) {
      throw new Error('not supported')
    }
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomAvatar,
      data: {
        roomId,
        avatarFilebox: JSON.stringify(fileBox.toJSON()),
      }
    })
    if (data.avatarFilebox) {
      return FileBox.fromJSON(data.avatarFilebox)
    }
    return
  }

  override async roomCreate(contactIds: string[], topic?: string) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomCreate,
      data: {
        contactIds,
        topic,
      }
    })
    return data.roomId
  }

  override async roomDel(roomId: string, contactIds: string | string[]) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomDel,
      data: {
        roomId,
        contactIds: Array.isArray(contactIds) ? contactIds : [contactIds],
      }
    })
  }

  override async roomDelV2(roomId: string, contactIds: string[]): Promise<RoomDelV2Response> {
    if (this.options.roomMemberV2 !== true) {
      throw new Error('roomDelV2 is not a function')
    }
    return sendRoomMemberV2Command(this.mqManager, {
      commandType: MqCommandType.roomDelV2,
      data: { roomId, contactIds },
    })
  }

  override async roomList() {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomList,
      data: {},
    })
    return data.roomIds
  }

  override async roomQRCode(roomId: string) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomQRCode,
      data: {
        roomId,
      }
    })
    return data.qrCode
  }

  override async roomParseDynamicQRCode(url: string) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomParseDynamicQRCode,
      data: {
        url,
      }
    })
    return data.dynamicQRCodeResult
  }

  override async roomQuit(roomId: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomQuit,
      data: {
        roomId,
      }
    })
  }

  override async roomTopic(roomId: string): Promise<string>
  override async roomTopic(roomId: string, topic: string): Promise<void>
  override async roomTopic(roomId: string, topic?: string): Promise<string | void> {
    if (!topic) {
      const payload = await this.roomPayload(roomId)
      return payload.topic || ''
    }
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomTopic,
      data: {
        roomId,
        topic,
      }
    })
  }

  override async roomRemark(roomId: string, remark: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomRemark,
      data: {
        roomId,
        remark,
      }
    })
  }

  override async roomOwnerTransfer(roomId: string, contactId: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomOwnerTransfer,
      data: {
        roomId,
        contactId,
      }
    })
  }

  override async roomDismiss(roomId: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomDismiss,
      data: {
        roomId,
      }
    })
  }

  override async roomPermission(roomId: string, permissions?: PUPPET.types.RoomPermission) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomPermission,
      data: {
        roomId,
        permissions,
      }
    })
    return data.permissions
  }

  override async roomAddAdmins(roomId: string, contactIds: string[]) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomAddAdmins,
      data: {
        roomId,
        contactIds,
      }
    })
  }

  override async roomDelAdmins(roomId: string, contactIds: string[]) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomDelAdmins,
      data: {
        roomId,
        contactIds,
      }
    })
  }

  override async roomRawPayload(
    id: string,
  ): Promise<PUPPET.payloads.Room> {
    // TODO: add local cache

    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomPayload,
      data: {
        roomId: id,
      },
    })
    return data.payload
  }

  override async roomRawPayloadParser(
    payload: PUPPET.payloads.Room,
  ): Promise<PUPPET.payloads.Room> {
    return payload
  }

  override async roomAnnounce(roomId: string): Promise<string>
  override async roomAnnounce(roomId: string, text: string): Promise<void>
  override async roomAnnounce(roomId: string, announcement?: string): Promise<string | void> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomAnnounce,
      data: {
        roomId,
        announcement,
      }
    })
    return data.announcement || ''
  }
  
  // room member

  override async roomMemberList(roomId: string) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomMemberList,
      data: {
        roomId,
      }
    })
    return data.contactIds
  }

  override async roomMemberRawPayload(roomId: string, contactId: string) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomMemberPayload,
      data: {
        roomId,
        contactId,
      }
    })
    return data.payload
  }

  override async roomMemberRawPayloadParser(
    payload: PUPPET.payloads.RoomMember,
  ): Promise<PUPPET.payloads.RoomMember> {
    return payload
  }

  override async batchRoomMemberRawPayload(roomId: string, contactIds: string[]) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.batchRoomMemberPayload,
      data: {
        roomId,
        contactIds,
      }
    })
    return new Map(Object.entries(data))
  }

  // room invitation

  override async roomInvitationAccept(roomInvitationId: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomInvitationAccept,
      data: {
        roomInvitationId,
      }
    })
  }

  override async roomInvitationAcceptByQRCode(qrCode: string) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomInvitationAcceptByQRCode,
      data: {
        qrCode,
      }
    })
    const roomPayload = await this.roomPayload(data.roomId)
    return {
      roomId: data.roomId,
      chatId: roomPayload.handle || '',
    }
  }

  override async roomInvitationRawPayload(roomInvitationId: string) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.roomInvitationPayload,
      data: {
        roomInvitationId,
      }
    })
    return data.payload
  }

  override async roomInvitationRawPayloadParser(
    payload: PUPPET.payloads.RoomInvitation,
  ): Promise<PUPPET.payloads.RoomInvitation> {
    return payload
  }
  
  
  // post

  override async postSearch(
    filter: PUPPET.filters.Post,
    pagination: PUPPET.filters.PaginationRequest,
  ): Promise<PUPPET.filters.PaginationResponse<string[]>> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.postSearch,
      data: {
        filter,
        pagination,
      },
    })
    return data
  }

  override async postRawPayload(id: string): Promise<PUPPET.payloads.Post> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.postPayload,
      data: {
        postId: id,
      },
    })
    return data.payload
  }

  override async postRawPayloadParser(
    payload: PUPPET.payloads.Post,
  ): Promise<PUPPET.payloads.Post> {
    return payload
  }

  override async postPayloadSayable(
    postId: string,
    sayableId: string,
  ): Promise<PUPPET.payloads.Sayable> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.postPayloadSayable,
      data: {
        postId,
        sayableId,
      },
    })
    return data.sayable
  }

  override async postPublish(payload: PUPPET.payloads.PostClient) {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.postPublish,
      data: {
        post: payload,
      },
    })
    return data.postId
  }

  override async postUnpublish(id: string) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.postUnpublish,
      data: {
        postId: id,
      },
    })
  }

  override async tap(postId: string, type: PUPPET.types.Tap = PUPPET.types.Tap.Like, tap = true) {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.tap,
      data: {
        postId,
        type,
        tap,
      },
    })
    return tap
  }

  override async logout(reason?: string, event = false) {
    await super.logout(reason)

    if (event) {
      return
    }

    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.logout,
      data: {
        reason,
      },
    })
  }

  override async listIntentComments(query: PUPPET.filters.PaginationRequest): Promise<PUPPET.filters.PaginationResponse<PUPPET.payloads.IntentComment[]>> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.listIntentComments,
      data: query
    })
    return data
  }

  override async intentCommentPayload(id: string): Promise<PUPPET.payloads.IntentComment> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.intentCommentPayload,
      data: {
        intentCommentId: id,
      }
    })
    return data.payload
  }

  override async wxxdShopPayload(): Promise<PUPPET.payloads.WxxdShop> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.wxxdShopPayload,
      data: {},
    })
    return data.payload
  }

  override async listWxxdProducts(query: PUPPET.filters.PaginationRequest): Promise<PUPPET.filters.PaginationResponse<PUPPET.payloads.WxxdProduct[]>> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.listWxxdProducts,
      data: query
    })
    return data
  }

  override async wxxdProductPayload(id: string): Promise<PUPPET.payloads.WxxdProduct> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.wxxdProductPayload,
      data: {
        productId: id,
      }
    })
    return data.payload
  }

  override async listWxxdOrders(query: PUPPET.filters.PaginationRequest): Promise<PUPPET.filters.PaginationResponse<PUPPET.payloads.WxxdOrder[]>> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.listWxxdOrders,
      data: query
    })
    return data
  }

  override async wxxdOrderPayload(id: string): Promise<PUPPET.payloads.WxxdOrder> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.wxxdOrderPayload,
      data: {
        orderId: id,
      }
    })
    return data.payload
  }

  override async updateWxxdMerchantnotes(orderId: string, merchantNotes: string): Promise<void> {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.updateWxxdMerchantNotes,
      data: {
        orderId,
        merchantNotes,
      }
    })
  }

  override async getWxxdOrderDeliveryCompanyList(): Promise<PUPPET.payloads.WxxdOrderDeliveryCompany[]> {
    const data = await this.mqManager.sendMqCommand({
      commandType: MqCommandType.getWxxdOrderDeliveryCompanyList,
      data: {}
    })
    return data.deliveryCompanyList
  }

  override async wxxdOrderDeliverySend(req: WxxdOrderDeliverySendRequest): Promise<void> {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.wxxdOrderDeliverySend,
      data: {
        orderId: req.orderId,
        deliveryId: req.deliveryId,
        waybillId: req.waybillId,
      }
    })
  }

  override async wxxdOrderGenAfterSaleOrder(req: WxxdOrderGenAfterSaleOrderRequest): Promise<void> {
    await this.mqManager.sendMqCommand({
      commandType: MqCommandType.wxxdOrderGenAfterSaleOrder,
      data: {
        orderId: req.orderId,
        reason: req.reason,
      }
    })
  }

  initEvents() {
    this.mqManager
      .on('dong', (data: PUPPET.payloads.EventDong) => {
        this.emit('dong', data)
      })
      .on('login', (data: PUPPET.payloads.EventLogin) => {
        this.__currentUserId = data.contactId
        this.emit('login', data)
      })
      .on('post-comment', (data: PUPPET.payloads.EventPostComment) => {
        this.emit('post-comment', data)
      })
      .on('login-url', (data: PUPPET.payloads.EventLoginUrl) => {
        this.__currentUserId = undefined
        this.emit('login-url', data)
      })
      .on('scan', (data: PUPPET.payloads.EventScan) => {
        this.emit('scan', data)
      })
      .on('dirty', (data: PUPPET.payloads.EventDirty) => {
        this.emit('dirty', data)
      })
      .on('logout', (data: PUPPET.payloads.EventLogout) => {
        this.logout(data.data, true).catch(e =>
          this.log.error('PuppetService', 'onGrpcStreamEvent() this.logout() rejection %s',
            (e as Error).message,
          )
        )
      })
      .on('ready', (data: PUPPET.payloads.EventReady) => {
        this.emit('ready', data)
      })
      .on('message', (data: PUPPET.payloads.EventMessage) => {
        this.emit('message', data)
      })
      .on('friendship', (data: PUPPET.payloads.EventFriendship) => {
        this.emit('friendship', data)
      })
      .on('room-invite', (data: PUPPET.payloads.EventRoomInvite) => {
        this.emit('room-invite', data)
      })
      .on('room-join', (data: PUPPET.payloads.EventRoomJoin) => {
        this.emit('room-join', data)
      })
      .on('room-leave', (data: PUPPET.payloads.EventRoomLeave) => {
        this.emit('room-leave', data)
      })
      .on('room-topic', (data: PUPPET.payloads.EventRoomTopic) => {
        this.emit('room-topic', data)
      })
      .on('room-announce', (data: PUPPET.payloads.EventRoomAnnounce) => {
        this.emit('room-announce', data)  
      })
      .on('verify-code', (data: PUPPET.payloads.EventVerifyCode) => {
        this.emit('verify-code', data)
      })
      .on('intent-comment', (data: PUPPET.payloads.EventIntentComment) => {
        this.emit('intent-comment', data)
      })
      .on('contact-enter-conversation', (data: PUPPET.payloads.EventContactEnterConversation) => {
        this.emit('contact-enter-conversation', data)
      })
      .on('contact-lead-filled', (data: PUPPET.payloads.EventContactLeadFilled) => {
        this.emit('contact-lead-filled', data)
      })
      .on('wxxd-shop', () => {
        this.emit('wxxd-shop', {})
      })
      .on('wxxd-product', (data: PUPPET.payloads.EventWxxdProduct) => {
        this.emit('wxxd-product', data)
      })
      .on('wxxd-order', (data: PUPPET.payloads.EventWxxdOrder) => {
        this.emit('wxxd-order', data)
      })
  }

  removeEvents() {
    this.mqManager.removeAllListeners()
  }
}

export { PuppetRabbit }

export default PuppetRabbit
