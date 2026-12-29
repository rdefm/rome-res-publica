// Fills the {placeholders} event content may use.

export interface EventTextValues {
  clientName?: string;
  clientType?: string;
  gensName: string;
  gensSurname: string;
  gensPlural: string;
}

export function fillEventText(text: string, values: EventTextValues): string {
  return text
    .replace('{clientName}', values.clientName ?? 'a stranger')
    .replace('{clientType}', values.clientType ?? 'client')
    .replace('{gensName}', values.gensName)
    .replace('{gensSurname}', values.gensSurname)
    .replace('{gensPlural}', values.gensPlural);
}
