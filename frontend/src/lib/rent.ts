import type { FinancialMovement } from "./financial-api";
import { MONTHS, todayIso } from "./format";
import type { Client } from "./schemas";

/** Dia do mês em que o aluguel vence (cláusula 3ª do modelo de contrato). */
export const RENT_DUE_DAY = 10;

export type OpenRent = {
  /** Mês de referência, AAAA-MM. */
  ref: string;
  dueDate: string;
  amount: number;
  overdue: boolean;
};

export function refLabel(ref: string): string {
  const [year, month] = ref.split("-").map(Number);
  return `${MONTHS[month - 1]}/${year}`;
}

function refOf(iso: string) {
  return iso.slice(0, 7);
}

function nextRef(ref: string) {
  const [year, month] = ref.split("-").map(Number);
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
}

/**
 * Aluguéis em aberto de um contrato, do início até o mês atual (ou o vencimento, se já passou).
 * Um mês conta como pago quando foi recebido pelo botão "Receber pagamento" (fica registrado no contrato)
 * ou, para lançamentos antigos sem mês de referência, quando há entrada do mesmo imóvel naquele mês.
 */
export function openRents(client: Client, movements: FinancialMovement[]): OpenRent[] {
  if (client.contractStatus === "Em Análise") return [];
  const today = todayIso();
  const paidRefs = new Set(client.payments.map((payment) => payment.ref));
  const usedMovements = new Set(client.payments.map((payment) => payment.movementId));
  const legacyPaidRefs = new Set(
    movements
      .filter((item) => item.type === "INCOME" && item.propertyRegistration === client.propertyCode && !usedMovements.has(item.id))
      .map((item) => refOf(item.date))
  );
  const lastRef = refOf(client.contractEndDate < today ? client.contractEndDate : today);
  const open: OpenRent[] = [];
  let guard = 0;
  for (let ref = refOf(client.contractStartDate); ref <= lastRef && guard < 240; ref = nextRef(ref), guard += 1) {
    if (paidRefs.has(ref) || legacyPaidRefs.has(ref)) continue;
    const dueDate = `${ref}-${String(RENT_DUE_DAY).padStart(2, "0")}`;
    open.push({ ref, dueDate, amount: client.monthlyRent, overdue: dueDate < today });
  }
  return open;
}

export function receivePaymentHref(clientId: string, ref: string) {
  return `/financeiro?receber=${encodeURIComponent(clientId)}&ref=${encodeURIComponent(ref)}`;
}

/**
 * Mês a receber quando o botão não diz qual: o aluguel em aberto mais antigo; sem nenhum em aberto,
 * o mês seguinte ao último pago (pagamento adiantado).
 */
export function nextRentRef(client: Client, movements: FinancialMovement[]): string {
  const open = openRents(client, movements);
  if (open.length > 0) return open[0].ref;
  const start = refOf(client.contractStartDate);
  const today = refOf(todayIso());
  // Sem nada em aberto, o mês atual já está pago (ou o contrato ainda não começou).
  let ref = start > today ? start : nextRef(today);
  const paid = new Set(client.payments.map((payment) => payment.ref));
  for (let guard = 0; paid.has(ref) && guard < 240; guard += 1) ref = nextRef(ref);
  return ref;
}

export function receiveNextPaymentHref(clientId: string) {
  return `/financeiro?receber=${encodeURIComponent(clientId)}`;
}

export function receivePropertyPaymentHref(propertyCode: string) {
  return `/financeiro?imovel=${encodeURIComponent(propertyCode)}`;
}
