import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { env } from '@/env';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateBreadcrumbs(pathname: string) {
  const paths = pathname.split('/').filter(Boolean);
  return paths.map((path, index) => {
    const href = `/${paths.slice(0, index + 1).join('/')}`;
    // A segment after /admin/traces is a trace's id, which says nothing.
    const isTraceId =
      index === 2 && paths[0] === 'admin' && paths[1] === 'traces';
    const label = isTraceId
      ? 'Trace'
      : path.charAt(0).toUpperCase() + path.slice(1);
    const isLast = index === paths.length - 1;
    return { href, label, isLast };
  });
}

// utility to normalize domain input for URL fields
export function normalizeDomainInput(input: string): string {
  return input
    .trim()
    .replace(/^@+/, '') // remove leading @
    .replace(/^(https?:\/\/)+/i, '') // remove all leading protocols
    .replace(/^[^a-zA-Z0-9]+/, ''); // remove any other non-domain leading chars
}

export function capitalizeFirstLetter(string: string) {
  return string.charAt(0).toUpperCase() + string.slice(1);
}

export function snakeCase(string: string) {
  return string.toLowerCase().replace(/ /g, '_');
}

export function kebabCase(string: string) {
  return string.toLowerCase().replace(/ /g, '-');
}

export const sentenceCase = (str: string): string => {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

export const lowerCase = (str: string): string => {
  return str.charAt(0).toLowerCase() + str.slice(1).toLowerCase();
};

export const titleCase = (str: string): string => {
  return str
    .toLowerCase()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

export const isValidUrl = (string: string) => {
  try {
    new URL(string);
    return true;
  } catch {
    return false;
  }
};

export function formatNumberShort(num: number | string): string {
  // Convert string numbers with commas to number type
  const normalizedNum =
    typeof num === 'string' ? Number(num.replace(/,/g, '')) : num;

  const lookup = [
    { value: 1e9, symbol: 'B' },
    { value: 1e6, symbol: 'M' },
    { value: 1e3, symbol: 'k' },
  ];

  const item = lookup.find((item) => Math.abs(normalizedNum) >= item.value);

  if (item) {
    const formattedNum = (normalizedNum / item.value)
      .toFixed(1)
      .replace(/\.0$/, '');
    return `${formattedNum}${item.symbol}`;
  }

  return normalizedNum.toString();
}

export const absoluteUrl = (path: string) => {
  return new URL(path, env.NEXT_PUBLIC_APP_URL).toString();
};
