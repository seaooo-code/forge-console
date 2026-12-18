export type RoleRequestFormState = {
  roleKey: string;
  applicationId: string;
  reason: string;
  /** 从审批时刻起算的天数，0 表示永久。 */
  durationDays: number;
};
