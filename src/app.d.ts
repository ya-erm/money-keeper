/* eslint-disable @typescript-eslint/no-empty-object-type */

// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
// and what to do when importing types

declare namespace App {
  interface PageState {
    subScreens?: string[];
    categoryIconPicker?: boolean;
    accountIconPicker?: boolean;
    debtContactFromList?: boolean;
  }
  interface Locals {
    // userId: number | null;
    // groupId: number | null;
    // uuid: string | null;
    // locale?: string;
  }
  interface PageData {
    // userId: number | null;
    // groupId: number | null;
    // uuid?: string | null;
  }
  interface Error {
    code?: import('#lib/api/ApiError.js').ApiErrorCode;
  }
  // interface Platform {}
}
