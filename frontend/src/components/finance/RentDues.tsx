"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HandCoins } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { useCan } from "@/lib/permissions";
import { openRents, receiveNextPaymentHref, receivePaymentHref, refLabel } from "@/lib/rent";
import { FINANCE_CHANGED_EVENT, financialApi, type FinancialMovement } from "@/lib/financial-api";
import type { Client } from "@/lib/schemas";

const MAX_SHOWN = 6;

/** Todas as movimentações (para saber quais meses já foram pagos); null enquanto carrega. */
export function useAllMovements(): FinancialMovement[] | null {
  const [movements, setMovements] = useState<FinancialMovement[] | null>(null);
  useEffect(() => {
    let active = true;
    const load = () =>
      financialApi
        .allMovements()
        .then((all) => active && setMovements(all))
        .catch(() => active && setMovements([]));
    void load();
    window.addEventListener(FINANCE_CHANGED_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(FINANCE_CHANGED_EVENT, load);
    };
  }, []);
  return movements;
}

/** Aluguéis em aberto de um contrato, cada um com "Receber pagamento" (abre a entrada já preenchida). */
export function RentDues({ client, movements, showName = false }: { client: Client; movements: FinancialMovement[] | null; showName?: boolean }) {
  const canEdit = useCan("edit");
  const title = showName ? `Aluguéis em aberto — ${client.name}` : "Aluguéis em aberto";

  if (client.contractStatus === "Em Análise") {
    return (
      <section>
        <h3 style={{ fontSize: 15, margin: "4px 0 8px", color: "var(--ui-primary)" }}>{title}</h3>
        <p className="ui-field-hint">Contrato em análise: os aluguéis começam a contar depois da assinatura.</p>
      </section>
    );
  }
  if (movements === null) {
    return (
      <section>
        <h3 style={{ fontSize: 15, margin: "4px 0 8px", color: "var(--ui-primary)" }}>{title}</h3>
        <div className="ui-skeleton" style={{ height: 22 }} />
      </section>
    );
  }

  const open = openRents(client, movements);
  const shown = open.slice(0, MAX_SHOWN);
  return (
    <section>
      <h3 style={{ fontSize: 15, margin: "4px 0 8px", color: "var(--ui-primary)" }}>{title}</h3>
      {open.length === 0 ? (
        <p className="ui-field-hint" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          Nenhum aluguel em aberto.
          {canEdit ? (
            <Link href={receiveNextPaymentHref(client.id)} className="ui-btn ui-btn-secondary ui-btn-sm">
              <HandCoins size={14} aria-hidden="true" /> Receber pagamento adiantado
            </Link>
          ) : null}
        </p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
          {shown.map((rent) => (
            <li
              key={rent.ref}
              style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 14 }}
            >
              <span>
                <strong>{refLabel(rent.ref)}</strong> — {formatCurrency(rent.amount)}{" "}
                <span className={`ui-badge ${rent.overdue ? "ui-badge-danger" : "ui-badge-warning"}`}>
                  {rent.overdue ? `atrasado desde ${formatDate(rent.dueDate)}` : `vence em ${formatDate(rent.dueDate)}`}
                </span>
              </span>
              {canEdit ? (
                <Link href={receivePaymentHref(client.id, rent.ref)} className="ui-btn ui-btn-primary ui-btn-sm">
                  <HandCoins size={14} aria-hidden="true" /> Receber pagamento
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {open.length > shown.length ? (
        <p className="ui-field-hint" style={{ marginTop: 6 }}>
          E mais {open.length - shown.length} mês(es) em aberto depois desses.
        </p>
      ) : null}
    </section>
  );
}
