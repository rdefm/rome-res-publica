// Fills the {placeholders} event content may use.

export interface EventTextValues {
  clientName?: string;
  clientType?: string;
  gensName: string;
  gensSurname: string;
  gensPlural: string;
}

/** Every placeholder filled here, so content cannot use one as a cast role. */
export const TEXT_PLACEHOLDERS = ['clientName', 'clientType', 'gensName', 'gensSurname', 'gensPlural'];

export function fillEventText(text: string, values: EventTextValues): string {
  return text
    .replace('{clientName}', values.clientName ?? 'a stranger')
    .replace('{clientType}', values.clientType ?? 'client')
    .replace('{gensName}', values.gensName)
    .replace('{gensSurname}', values.gensSurname)
    .replace('{gensPlural}', values.gensPlural);
}
