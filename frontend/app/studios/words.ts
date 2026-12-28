/* "Studios in the United States", "Studios in Japan" */
export const the = (n: string) => (/^(United |Netherlands|Philippines|Czech Republic)/.test(n) ? `the ${n}` : n);
