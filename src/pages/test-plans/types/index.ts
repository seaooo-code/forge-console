export type TestPlanStatusFilter = "open" | "closed";

export type TestPlanListFilters = {
  applicationId: string;
  environment: string;
  status: TestPlanStatusFilter;
};

export type TestPlanCreateFormState = {
  applicationId: string;
  environment: string;
  name: string;
  link: string;
  ttlDays: string;
};

export type TestPlanSettingsFormState = {
  link: string;
  name: string;
  /** 为空表示不修改有效期。 */
  ttlDays: string;
};

export type TestPlanItemFormState = {
  moduleId: string;
  branch: string;
  mode: "follow" | "pinned";
  buildRecordId: string;
};

export type TestPlanMemberFormState = {
  /** 每行一个成员：userId，后面可以跟空格、逗号或制表符再写备注。 */
  text: string;
};

export type TestPlanMemberDraft = {
  userId: string;
  note: string;
};

export type TestAccountFormState = {
  environment: string;
  userId: string;
  note: string;
};

/** 在线上现状里为一个模块建提测单的表单。 */
export type ModuleTestPlanFormState = {
  branch: string;
  members: string;
  name: string;
  ttlDays: string;
};
