import { formatCurrency, normalizeText } from "./format";
import type { Client } from "./schemas";

/** Meses inteiros entre o início e o vencimento do contrato (mínimo 1). */
function contractMonths(start: string, end: string): number {
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  let months = (ey - sy) * 12 + (em - sm);
  if (ed < sd) months -= 1;
  return Math.max(1, months);
}

/** Campos dos modelos de Documentos (contrato, recibo, termo) preenchidos com os dados da locação. */
export function clientPrefill(client: Client): Record<string, string> {
  return {
    imovel: `${client.propertyCode} - ${client.propertyAddress}`,
    inquilino: client.name,
    cpfCnpj: client.cpf,
    fiador: client.guarantorName,
    valor: formatCurrency(client.monthlyRent),
    dataInicio: client.contractStartDate,
    prazoMeses: String(contractMonths(client.contractStartDate, client.contractEndDate)),
  };
}

/** Contrato que vale para o imóvel: o mais recente que não está encerrado. */
export function currentClientOfProperty(clients: Client[], propertyCode: string): Client | null {
  const candidates = clients
    .filter((client) => client.propertyCode === propertyCode && client.contractStatus !== "Encerrado")
    .sort((a, b) => b.contractStartDate.localeCompare(a.contractStartDate));
  return candidates[0] ?? null;
}

/**
 * Cliente (contrato) de um imóvel: primeiro o que tem o nome do inquilino atual do imóvel,
 * depois o contrato vigente mais recente do imóvel e, por fim, qualquer cliente com esse nome.
 */
export function clientOfProperty(clients: Client[], propertyCode: string, tenantName?: string | null): Client | null {
  const name = tenantName ? normalizeText(tenantName) : "";
  const sameName = (client: Client) => name !== "" && normalizeText(client.name) === name;
  return (
    clients.find((client) => client.propertyCode === propertyCode && sameName(client)) ??
    currentClientOfProperty(clients, propertyCode) ??
    clients.filter(sameName).sort((a, b) => b.contractStartDate.localeCompare(a.contractStartDate))[0] ??
    null
  );
}
