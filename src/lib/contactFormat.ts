/** US phone numbers, stored and shown as +1-XXX-YYY-ZZZZ. */
export const US_PHONE_REGEX = /^\+1-\d{3}-\d{3}-\d{4}$/;
export const US_ZIP_REGEX = /^\d{5}(-\d{4})?$/;

/** Formats as the user types: keeps digits only and drops a leading country code. */
export const formatUsPhone = (input: string): string => {
  let digits = input.replace(/\D/g, '');
  // A US area code never starts with 1, so a leading 1 is always the country code.
  if (digits.startsWith('1')) digits = digits.slice(1);
  digits = digits.slice(0, 10);
  if (!digits) return '';
  return ['+1', digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join('-');
};

export interface PostalAddress {
  street: string;
  city: string;
  state: string;
  zip: string;
}

/** Stored as two lines: "street\nCity, ST 12345". */
export const joinAddress = ({ street, city, state, zip }: PostalAddress): string => {
  const region = [state.trim(), zip.trim()].filter(Boolean).join(' ');
  const line2 = [city.trim(), region].filter(Boolean).join(', ');
  return [street.trim(), line2].filter(Boolean).join('\n');
};

export const splitAddress = (value: string | null | undefined): PostalAddress => {
  const [street = '', line2 = ''] = (value ?? '').split('\n');
  const match = line2.match(/^(.*?),\s*(.*?)\s*(\d{5}(?:-\d{4})?)?$/);
  return {
    street,
    city: match ? match[1] : line2,
    state: match?.[2] ?? '',
    zip: match?.[3] ?? '',
  };
};
