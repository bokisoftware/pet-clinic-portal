import type { LoginLinkSentResponse, Session } from '../api/generated';

export type SessionReply = { data: Session };

export type SessionOrEmailedReply = { data: Session | LoginLinkSentResponse };
