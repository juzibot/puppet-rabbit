import { types } from "@juzi/wechaty-puppet"
import * as PuppetDTO from "./puppet"

export interface MqSendMessage {
  traceId?: string
  commandType: MqCommandType
  data: string
}

export interface MqReceiveMessage {
  traceId: string
  type: MqMessageType
  eventType?: types.PuppetEventName,
  data: string
  code?: number
  error?: string
}

export enum MqMessageType {
  command = 'command',
  event = 'event',
}

export enum MqCommandType {
  start = 'start',
  ding = 'ding',

  contactPayload = 'contactPayload',
  contactList = 'contactList',
  contactPayloadModify = 'contactPayloadModify',

  roomAdd = 'roomAdd',
  roomAddV2 = 'roomAddV2',
  roomAvatar = 'roomAvatar',
  roomCreate = 'roomCreate',
  roomDel = 'roomDel',
  roomDelV2 = 'roomDelV2',
  roomList = 'roomList',
  roomQRCode = 'roomQRCode',
  roomParseDynamicQRCode = 'roomParseDynamicQRCode',
  roomQuit = 'roomQuit',
  roomTopic = 'roomTopic',
  roomRemark = 'roomRemark',
  roomOwnerTransfer = 'roomOwnerTransfer',
  roomDismiss = 'roomDismiss',
  roomPermission = 'roomPermission',
  roomAddAdmins = 'roomAddAdmins',
  roomDelAdmins = 'roomDelAdmins',
  roomPayload = 'roomPayload',
  roomAnnounce = 'roomAnnounce',

  roomMemberList = 'roomMemberList',
  roomMemberPayload = 'roomMemberPayload',
  batchRoomMemberPayload = 'batchRoomMemberRawPayload',

  roomInvitationAccept = 'roomInvitationAccept',
  roomInvitationAcceptByQRCode = 'roomInvitationAcceptByQRCode',
  roomInvitationPayload = 'roomInvitationPayload',

  conversationReadMark = 'conversationReadMark',
  endConversation = 'endConversation',
  messagePayload = 'messagePayload',
  messageSendText = 'messageSendText',
  messageSendFile = 'messageSendFile',
  messageSendEmail = 'messageSendEmail',
  messageSendMiniProgram = 'messageSendMiniProgram',
  messageSendUrl = 'messageSendUrl',
  messageSendLocation = 'messageSendLocation',
  messageSendChannel = 'messageSendChannel',
  messageSendContact = 'messageSendContact',
  messageSendConsultCard = 'messageSendConsultCard',
  messageSendDouyinOneClickPhoneCollection = 'messageSendDouyinOneClickPhoneCollection',
  messageSendPost = 'messageSendPost',
  messageSendWxxdProduct = 'messageSendWxxdProduct',
  messageSendWxxdOrder = 'messageSendWxxdOrder',

  listConsultCards = 'listConsultCards',
  messageConsultCard = 'messageConsultCard',
  messageQuestionList = 'messageQuestionList',
  messageSendPremiumOnlineAppointmentCard = 'messageSendPremiumOnlineAppointmentCard',
  listPremiumOnlineAppointmentCards = 'listPremiumOnlineAppointmentCards',
  messagePremiumOnlineAppointmentCard = 'messagePremiumOnlineAppointmentCard',

  messageRecall = 'messageRecall',
  messageForward = 'messageForward',

  messageImage = 'messageImage',
  messageFile = 'messageFile',
  messageEmail = 'messageEmail',
  messageUrl = 'messageUrl',
  messageLocation = 'messageLocation',
  messageContact = 'messageContact',
  messageMiniProgram = 'messageMiniProgram',
  messageChatHistory = 'messageChatHistory',
  messageWxxdProduct = 'messageWxxdProduct',
  messageWxxdOrder = 'messageWxxdOrder',

  friendshipPayload = 'friendshipPayload',
  friendshipSearchHandle = 'friendshipSearchHandle',
  friendshipSearchPhone = 'friendshipSearchPhone',
  friendshipAdd = 'friendshipAdd',
  friendshipAccept = 'friendshipAccept',

  postSearch = 'postSearch',
  postPayload = 'postPayload',
  postPayloadSayable = 'postPayloadSayable',
  postPublish = 'postPublish',
  dirtyPayload = 'dirtyPayload',
  postUnpublish = 'postUnpublish',
  tap = 'tap',
  logout = 'logout',

  listIntentComments = 'listIntentComments',
  intentCommentPayload = 'intentCommentPayload',

  wxxdShopPayload = 'wxxdShopPayload',
  listWxxdProducts = 'listWxxdProducts',
  wxxdProductPayload = 'wxxdProductPayload',
  listWxxdOrders = 'listWxxdOrders',
  wxxdOrderPayload = 'wxxdOrderPayload',
  updateWxxdMerchantNotes = 'updateWxxdMerchantNotes',
  getWxxdOrderDeliveryCompanyList = 'getWxxdOrderDeliveryCompanyList',
  wxxdOrderDeliverySend = 'wxxdOrderDeliverySend',
  wxxdOrderGenAfterSaleOrder = 'wxxdOrderGenAfterSaleOrder',
}

export interface MqCommandResponseWaiter {
  resolver: (data: any) => void
  rejector: (e: Error) => void
  traceId: string
  timer: NodeJS.Timeout
}

export type MqRequest<T extends MqCommandType> = {
  traceId?: string,
  commandType: T,
  data: T extends keyof PuppetRequestTypeMap ? PuppetRequestTypeMap[T] : never
}

export type MqResponse<T extends MqCommandType> = T extends keyof PuppetResponseTypeMap ? PuppetResponseTypeMap[T] : never

export type PuppetRequestTypeMap = {
  [MqCommandType.start]: PuppetDTO.StartRequest
  [MqCommandType.logout]: PuppetDTO.LogoutRequest
  [MqCommandType.ding]: PuppetDTO.DingRequest
  [MqCommandType.dirtyPayload]: PuppetDTO.DirtyPayloadRequest

  [MqCommandType.contactList]: PuppetDTO.ContactListRequest
  [MqCommandType.contactPayload]: PuppetDTO.ContactPayloadRequest
  [MqCommandType.contactPayloadModify]: PuppetDTO.ContactPayloadModifyRequest

  [MqCommandType.roomAdd]: PuppetDTO.RoomAddRequest
  [MqCommandType.roomAddV2]: PuppetDTO.RoomAddV2Request
  [MqCommandType.roomAvatar]: PuppetDTO.RoomAvatarRequest
  [MqCommandType.roomCreate]: PuppetDTO.RoomCreateRequest
  [MqCommandType.roomDel]: PuppetDTO.RoomDelRequest
  [MqCommandType.roomDelV2]: PuppetDTO.RoomDelV2Request
  [MqCommandType.roomList]: PuppetDTO.RoomListRequest
  [MqCommandType.roomQRCode]: PuppetDTO.RoomQRCodeRequest
  [MqCommandType.roomParseDynamicQRCode]: PuppetDTO.RoomParseDynamicQRCodeRequest
  [MqCommandType.roomQuit]: PuppetDTO.RoomQuitRequest
  [MqCommandType.roomTopic]: PuppetDTO.RoomTopicRequest
  [MqCommandType.roomRemark]: PuppetDTO.RoomRemarkRequest
  [MqCommandType.roomOwnerTransfer]: PuppetDTO.RoomOwnerTransferRequest
  [MqCommandType.roomDismiss]: PuppetDTO.RoomDismissRequest
  [MqCommandType.roomPermission]: PuppetDTO.RoomPermissionRequest
  [MqCommandType.roomAddAdmins]: PuppetDTO.RoomAddAdminsRequest
  [MqCommandType.roomDelAdmins]: PuppetDTO.RoomDelAdminsRequest
  [MqCommandType.roomPayload]: PuppetDTO.RoomPayloadRequest
  [MqCommandType.roomAnnounce]: PuppetDTO.RoomAnnounceRequest

  [MqCommandType.roomMemberList]: PuppetDTO.RoomMemberListRequest
  [MqCommandType.roomMemberPayload]: PuppetDTO.RoomMemberPayloadRequest
  [MqCommandType.batchRoomMemberPayload]: PuppetDTO.BatchRoomMemberPayloadRequest

  [MqCommandType.roomInvitationAccept]: PuppetDTO.RoomInvitationAcceptRequest
  [MqCommandType.roomInvitationAcceptByQRCode]: PuppetDTO.RoomInvitationAcceptByQRCodeRequest
  [MqCommandType.roomInvitationPayload]: PuppetDTO.RoomInvitationPayloadRequest

  [MqCommandType.conversationReadMark]: PuppetDTO.ConversationReadMarkRequest
  [MqCommandType.endConversation]: PuppetDTO.EndConversationRequest
  [MqCommandType.messagePayload]: PuppetDTO.MessagePayloadRequest
  [MqCommandType.messageSendText]: PuppetDTO.MessageSendTextRequest
  [MqCommandType.messageSendFile]: PuppetDTO.MessageSendFileRequest
  [MqCommandType.messageSendEmail]: PuppetDTO.MessageSendEmailRequest
  [MqCommandType.messageSendMiniProgram]: PuppetDTO.MessageSendMiniProgramRequest
  [MqCommandType.messageSendUrl]: PuppetDTO.MessageSendUrlRequest
  [MqCommandType.messageSendLocation]: PuppetDTO.MessageSendLocationRequest
  [MqCommandType.messageSendChannel]: PuppetDTO.MessageSendChannelRequest
  [MqCommandType.messageSendContact]: PuppetDTO.MessageSendContactRequest
  [MqCommandType.messageSendConsultCard]: PuppetDTO.MessageSendConsultCardRequest
  [MqCommandType.messageSendDouyinOneClickPhoneCollection]: PuppetDTO.MessageSendDouyinOneClickPhoneCollectionRequest
  [MqCommandType.messageSendPost]: PuppetDTO.MessageSendPostRequest
  [MqCommandType.messageSendWxxdProduct]: PuppetDTO.MessageSendWxxdProductRequest
  [MqCommandType.messageSendWxxdOrder]: PuppetDTO.MessageSendWxxdOrderRequest

  [MqCommandType.listConsultCards]: PuppetDTO.ListConsultCardsRequest
  [MqCommandType.messageConsultCard]: PuppetDTO.MessageConsultCardRequest
  [MqCommandType.messageQuestionList]: PuppetDTO.MessageQuestionListRequest
  [MqCommandType.messageSendPremiumOnlineAppointmentCard]: PuppetDTO.MessageSendPremiumOnlineAppointmentCardRequest
  [MqCommandType.listPremiumOnlineAppointmentCards]: PuppetDTO.ListPremiumOnlineAppointmentCardsRequest
  [MqCommandType.messagePremiumOnlineAppointmentCard]: PuppetDTO.MessagePremiumOnlineAppointmentCardRequest

  [MqCommandType.messageRecall]: PuppetDTO.MessageRecallRequest
  [MqCommandType.messageForward]: PuppetDTO.MessageForwardRequest

  [MqCommandType.messageImage]: PuppetDTO.MessageImageRequest
  [MqCommandType.messageFile]: PuppetDTO.MessageFileRequest
  [MqCommandType.messageEmail]: PuppetDTO.MessageEmailRequest
  [MqCommandType.messageUrl]: PuppetDTO.MessageUrlRequest
  [MqCommandType.messageLocation]: PuppetDTO.MessageLocationRequest
  [MqCommandType.messageContact]: PuppetDTO.MessageContactRequest
  [MqCommandType.messageMiniProgram]: PuppetDTO.MessageMiniProgramRequest
  [MqCommandType.messageChatHistory]: PuppetDTO.MessageChatHistoryRequest
  [MqCommandType.messageWxxdProduct]: PuppetDTO.MessageWxxdProductRequest
  [MqCommandType.messageWxxdOrder]: PuppetDTO.MessageWxxdOrderRequest

  [MqCommandType.friendshipPayload]: PuppetDTO.FriendshipPayloadRequest
  [MqCommandType.friendshipSearchHandle]: PuppetDTO.FriendshipSearchHandleRequest
  [MqCommandType.friendshipSearchPhone]: PuppetDTO.FriendshipSearchPhoneRequest
  [MqCommandType.friendshipAdd]: PuppetDTO.FriendshipAddRequest
  [MqCommandType.friendshipAccept]: PuppetDTO.FriendshipAcceptRequest

  [MqCommandType.postSearch]: PuppetDTO.PostSearchRequest
  [MqCommandType.postPayload]: PuppetDTO.PostPayloadRequest
  [MqCommandType.postPayloadSayable]: PuppetDTO.PostPayloadSayableRequest
  [MqCommandType.postPublish]: PuppetDTO.PostPublishRequest
  [MqCommandType.postUnpublish]: PuppetDTO.PostUnpublishRequest

  [MqCommandType.tap]: PuppetDTO.TapRequest

  [MqCommandType.listIntentComments]: PuppetDTO.ListIntentCommentsRequest
  [MqCommandType.intentCommentPayload]: PuppetDTO.IntentCommentPayloadRequest

  [MqCommandType.wxxdShopPayload]: PuppetDTO.WxxdShopPayloadRequest
  [MqCommandType.listWxxdProducts]: PuppetDTO.ListWxxdProductsRequest
  [MqCommandType.wxxdProductPayload]: PuppetDTO.WxxdProductPayloadRequest
  [MqCommandType.listWxxdOrders]: PuppetDTO.ListWxxdOrdersRequest
  [MqCommandType.wxxdOrderPayload]: PuppetDTO.WxxdOrderPayloadRequest
  [MqCommandType.updateWxxdMerchantNotes]: PuppetDTO.UpdateWxxdMerchantNotesRequest
  [MqCommandType.getWxxdOrderDeliveryCompanyList]: PuppetDTO.GetWxxdOrderDeliveryCompanyListRequest
  [MqCommandType.wxxdOrderDeliverySend]: PuppetDTO.WxxdOrderDeliverySendRequest
  [MqCommandType.wxxdOrderGenAfterSaleOrder]: PuppetDTO.WxxdOrderGenAfterSaleOrderRequest
}

export type PuppetResponseTypeMap = {
  [MqCommandType.start]: PuppetDTO.StartResponse
  [MqCommandType.logout]: PuppetDTO.LogoutResponse
  [MqCommandType.ding]: PuppetDTO.DingResponse
  [MqCommandType.dirtyPayload]: PuppetDTO.DirtyPayloadResponse

  [MqCommandType.contactList]: PuppetDTO.ContactListResponse
  [MqCommandType.contactPayload]: PuppetDTO.ContactPayloadResponse
  [MqCommandType.contactPayloadModify]: PuppetDTO.ContactPayloadModifyResponse

  [MqCommandType.roomAdd]: PuppetDTO.RoomAddResponse
  [MqCommandType.roomAddV2]: PuppetDTO.RoomAddV2Response
  [MqCommandType.roomAvatar]: PuppetDTO.RoomAvatarResponse
  [MqCommandType.roomCreate]: PuppetDTO.RoomCreateResponse
  [MqCommandType.roomDel]: PuppetDTO.RoomDelResponse
  [MqCommandType.roomDelV2]: PuppetDTO.RoomDelV2Response
  [MqCommandType.roomList]: PuppetDTO.RoomListResponse
  [MqCommandType.roomQRCode]: PuppetDTO.RoomQRCodeResponse
  [MqCommandType.roomParseDynamicQRCode]: PuppetDTO.RoomParseDynamicQRCodeResponse
  [MqCommandType.roomQuit]: PuppetDTO.RoomQuitResponse
  [MqCommandType.roomTopic]: PuppetDTO.RoomTopicResponse
  [MqCommandType.roomRemark]: PuppetDTO.RoomRemarkResponse
  [MqCommandType.roomOwnerTransfer]: PuppetDTO.RoomOwnerTransferResponse
  [MqCommandType.roomDismiss]: PuppetDTO.RoomDismissResponse
  [MqCommandType.roomPermission]: PuppetDTO.RoomPermissionResponse
  [MqCommandType.roomAddAdmins]: PuppetDTO.RoomAddAdminsResponse
  [MqCommandType.roomDelAdmins]: PuppetDTO.RoomDelAdminsResponse
  [MqCommandType.roomPayload]: PuppetDTO.RoomPayloadResponse
  [MqCommandType.roomAnnounce]: PuppetDTO.RoomAnnounceResponse

  [MqCommandType.roomMemberList]: PuppetDTO.RoomMemberListResponse
  [MqCommandType.roomMemberPayload]: PuppetDTO.RoomMemberPayloadResponse
  [MqCommandType.batchRoomMemberPayload]: PuppetDTO.BatchRoomMemberPayloadResponse

  [MqCommandType.roomInvitationAccept]: PuppetDTO.RoomInvitationAcceptResponse
  [MqCommandType.roomInvitationAcceptByQRCode]: PuppetDTO.RoomInvitationAcceptByQRCodeResponse
  [MqCommandType.roomInvitationPayload]: PuppetDTO.RoomInvitationPayloadResponse

  [MqCommandType.conversationReadMark]: PuppetDTO.ConversationReadMarkResponse
  [MqCommandType.endConversation]: PuppetDTO.EndConversationResponse
  [MqCommandType.messagePayload]: PuppetDTO.MessagePayloadResponse
  [MqCommandType.messageSendText]: PuppetDTO.MessageSendTextResponse
  [MqCommandType.messageSendFile]: PuppetDTO.MessageSendFileResponse
  [MqCommandType.messageSendEmail]: PuppetDTO.MessageSendEmailResponse
  [MqCommandType.messageSendMiniProgram]: PuppetDTO.MessageSendMiniProgramResponse
  [MqCommandType.messageSendUrl]: PuppetDTO.MessageSendUrlResponse
  [MqCommandType.messageSendLocation]: PuppetDTO.MessageSendLocationResponse
  [MqCommandType.messageSendChannel]: PuppetDTO.MessageSendChannelResponse
  [MqCommandType.messageSendContact]: PuppetDTO.MessageSendContactResponse
  [MqCommandType.messageSendConsultCard]: PuppetDTO.MessageSendConsultCardResponse
  [MqCommandType.messageSendDouyinOneClickPhoneCollection]: PuppetDTO.MessageSendDouyinOneClickPhoneCollectionResponse
  [MqCommandType.messageSendPost]: PuppetDTO.MessageSendPostResponse
  [MqCommandType.messageSendWxxdProduct]: PuppetDTO.MessageSendWxxdProductResponse
  [MqCommandType.messageSendWxxdOrder]: PuppetDTO.MessageSendWxxdOrderResponse

  [MqCommandType.listConsultCards]: PuppetDTO.ListConsultCardsResponse
  [MqCommandType.messageConsultCard]: PuppetDTO.MessageConsultCardResponse
  [MqCommandType.messageQuestionList]: PuppetDTO.MessageQuestionListResponse
  [MqCommandType.messageSendPremiumOnlineAppointmentCard]: PuppetDTO.MessageSendPremiumOnlineAppointmentCardResponse
  [MqCommandType.listPremiumOnlineAppointmentCards]: PuppetDTO.ListPremiumOnlineAppointmentCardsResponse
  [MqCommandType.messagePremiumOnlineAppointmentCard]: PuppetDTO.MessagePremiumOnlineAppointmentCardResponse

  [MqCommandType.messageRecall]: PuppetDTO.MessageRecallResponse
  [MqCommandType.messageForward]: PuppetDTO.MessageForwardResponse

  [MqCommandType.messageImage]: PuppetDTO.MessageImageResponse
  [MqCommandType.messageFile]: PuppetDTO.MessageFileResponse
  [MqCommandType.messageEmail]: PuppetDTO.MessageEmailResponse
  [MqCommandType.messageUrl]: PuppetDTO.MessageUrlResponse
  [MqCommandType.messageLocation]: PuppetDTO.MessageLocationResponse
  [MqCommandType.messageContact]: PuppetDTO.MessageContactResponse
  [MqCommandType.messageMiniProgram]: PuppetDTO.MessageMiniProgramResponse
  [MqCommandType.messageChatHistory]: PuppetDTO.MessageChatHistoryResponse
  [MqCommandType.messageWxxdProduct]: PuppetDTO.MessageWxxdProductResponse
  [MqCommandType.messageWxxdOrder]: PuppetDTO.MessageWxxdOrderResponse
  
  [MqCommandType.friendshipPayload]: PuppetDTO.FriendshipPayloadResponse
  [MqCommandType.friendshipSearchHandle]: PuppetDTO.FriendshipSearchHandleResponse
  [MqCommandType.friendshipSearchPhone]: PuppetDTO.FriendshipSearchPhoneResponse
  [MqCommandType.friendshipAdd]: PuppetDTO.FriendshipAddResponse
  [MqCommandType.friendshipAccept]: PuppetDTO.FriendshipAcceptResponse

  [MqCommandType.postSearch]: PuppetDTO.PostSearchResponse
  [MqCommandType.postPayload]: PuppetDTO.PostPayloadResponse
  [MqCommandType.postPayloadSayable]: PuppetDTO.PostPayloadSayableResponse
  [MqCommandType.postPublish]: PuppetDTO.PostPublishResponse
  [MqCommandType.postUnpublish]: PuppetDTO.PostUnpublishResponse

  [MqCommandType.tap]: PuppetDTO.TapResponse

  [MqCommandType.listIntentComments]: PuppetDTO.ListIntentCommentsResponse
  [MqCommandType.intentCommentPayload]: PuppetDTO.IntentCommentPayloadResponse

  [MqCommandType.wxxdShopPayload]: PuppetDTO.WxxdShopPayloadResponse
  [MqCommandType.listWxxdProducts]: PuppetDTO.ListWxxdProductsResponse
  [MqCommandType.wxxdProductPayload]: PuppetDTO.WxxdProductPayloadResponse
  [MqCommandType.listWxxdOrders]: PuppetDTO.ListWxxdOrdersResponse
  [MqCommandType.wxxdOrderPayload]: PuppetDTO.WxxdOrderPayloadResponse
  [MqCommandType.updateWxxdMerchantNotes]: PuppetDTO.UpdateWxxdMerchantNotesResponse
  [MqCommandType.getWxxdOrderDeliveryCompanyList]: PuppetDTO.GetWxxdOrderDeliveryCompanyListResponse
  [MqCommandType.wxxdOrderDeliverySend]: PuppetDTO.WxxdOrderDeliverySendResponse
  [MqCommandType.wxxdOrderGenAfterSaleOrder]: PuppetDTO.WxxdOrderGenAfterSaleOrderResponse
}
