/** BullMQ queue for transactional emails (API enqueues, worker sends). */
export const EMAIL_QUEUE_NAME = 'email.send';

export const EMAIL_JOB_SEND = 'send';

export const EMAIL_JOB_SEND_PLAIN = 'send-plain';

export interface SendPlainEmailJobPayload {
  to: string;
  subject: string;
  body: string;
}
