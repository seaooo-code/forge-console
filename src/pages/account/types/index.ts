export type AccountFormState = {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirm: string;
  username: string;
};

export type AccountPageProps = {
  onBack: () => void;
};
