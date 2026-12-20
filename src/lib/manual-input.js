// Reject background edits and password-manager fills, including while focused.
export function acceptManualInput(input, previousValue) {
  if (input === input.ownerDocument.activeElement && !input.matches(':is(:autofill, :-webkit-autofill)')) {
    return true;
  }
  input.value = previousValue;
  return false;
}
