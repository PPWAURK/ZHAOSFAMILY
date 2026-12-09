export const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
export const STORE_ID_PATTERN = /^[A-Z0-9-]{1,20}$/;
export const NOTE_MAX = 2000;
// Google Business Profile rejects review replies above 4096 characters.
export const REPLY_MAX = 4096;
export const URL_MAX = 1000;
