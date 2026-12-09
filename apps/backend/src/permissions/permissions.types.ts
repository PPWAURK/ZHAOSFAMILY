export const RECRUITMENT_NOTIFICATION_RECIPIENT_ROLE =
  'recruitment-notification-recipient';

export const BUILT_IN_ROLE_NAMES = [
  'super-admin',
  'store-manager',
  'store-manager-partner',
  'training-admin',
  'training-viewer',
  'examiner',
  'exam-candidate',
  RECRUITMENT_NOTIFICATION_RECIPIENT_ROLE,
] as const;

export type BuiltInRoleName = (typeof BUILT_IN_ROLE_NAMES)[number];

export type PermissionRoleItem = {
  name: string;
  description: string | null;
  permissions: string[];
};

export type PermissionUserItem = {
  id: number;
  name: string;
  email: string;
  accountStatus: string;
  restaurant: {
    id: number;
    name: string;
  };
  jobRole: string | null;
  managedRestaurants: {
    id: number;
    name: string;
  }[];
  roles: string[];
  permissions: string[];
};

export type ManageableRestaurantItem = {
  id: number;
  storeCode: number;
  name: string;
  address: string;
  photoObjectKey: string | null;
};
