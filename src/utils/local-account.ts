/** 本地账号的用户名和密码规则，和后端一致。返回 true 或错误提示，直接用作 React Hook Form 的 validate。 */

export const validateUsername = (value: string) =>
  /^[a-z0-9][a-z0-9._-]{2,63}$/.test(value.trim().toLowerCase()) ||
  "3 到 64 个字符，只能用字母、数字和 . _ -";

export function validatePassword(value: string) {
  const length = Array.from(value).length;
  return (length >= 12 && length <= 128) || "密码要有 12 到 128 个字符";
}
