export function formatChileanPhone(phone) {
  const localNumber = getChileanLocalNumber(phone);
  return `+56${localNumber}`;
}

export function getChileanLocalNumber(phone) {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  return digits.startsWith('56') ? digits.slice(2) : digits;
}
