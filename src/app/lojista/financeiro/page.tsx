/**
 * =============================================================================
 * src/app/lojista/financeiro/page.tsx — Resumo de Vendas por Meio de Pagamento
 * =============================================================================
 * Sem cobrança de comissões abusivas (valor central do TCC): o pagamento vai
 * direto para o comerciante (Pix direto, maquininha própria ou dinheiro).
 */

import { redirect } from "next/navigation";
import { Banknote, CreditCard, QrCode, Wallet } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/guards";
import { ordersRepo, storesRepo } from "@/lib/repositories";
import { MerchantShell } from "@/components/merchant/MerchantShell";
import { formatBRL, formatDateTimeBR, formatPaymentMethod } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MerchantFinancePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/lojista/financeiro");
  if (user.role !== "MERCHANT") redirect("/");
  const store = await storesRepo.findByOwnerId(user.id);
  if (!store || store.status !== "APPROVED") redirect("/lojista/aguardando-aprovacao");

  const orders = (await ordersRepo.listByStore(store.id)).filter(
    (o) => o.status !== "CANCELLED"
  );

  const pixTotal = orders
    .filter((o) => o.paymentMethod === "PIX")
    .reduce((a, b) => a + b.totalCents, 0);
  const cardTotal = orders
    .filter((o) => o.paymentMethod === "CARD")
    .reduce((a, b) => a + b.totalCents, 0);
  const cashTotal = orders
    .filter((o) => o.paymentMethod === "CASH")
    .reduce((a, b) => a + b.totalCents, 0);
  const grandTotal = pixTotal + cardTotal + cashTotal;

  return (
    <MerchantShell storeName={store.name} storeSlug={store.slug}>
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#1E293B]">
            Extrato &amp; Recebimentos
          </h1>
          <p className="text-xs text-slate-500">
            No PedeQuat 100% do valor das vendas vai direto para o comerciante,
            sem intermediários nem taxas por pedido.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-[#1B6B44] p-4 text-white">
            <p className="flex items-center gap-1.5 text-xs text-emerald-100">
              <Wallet className="h-4 w-4" />
              Total Geral
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold">
              {formatBRL(grandTotal)}
            </p>
            <p className="text-[11px] text-emerald-200">
              Taxa da plataforma: R$ 0,00
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <QrCode className="h-4 w-4 text-[#1B6B44]" />
              Pix Direto
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-[#1E293B]">
              {formatBRL(pixTotal)}
            </p>
            <p className="truncate font-mono text-[11px] text-slate-400">
              Chave: {store.pixKey}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <CreditCard className="h-4 w-4 text-sky-600" />
              Maquininha
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-[#1E293B]">
              {formatBRL(cardTotal)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <Banknote className="h-4 w-4 text-amber-600" />
              Dinheiro
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-[#1E293B]">
              {formatBRL(cashTotal)}
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="font-display text-sm font-extrabold text-[#1E293B]">
              Movimentações Recentes ({orders.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {orders.map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-display font-extrabold text-[#1E293B]">
                    {o.code} • {o.customerName}
                  </p>
                  <p className="text-slate-500">
                    {formatPaymentMethod(o.paymentMethod)} •{" "}
                    {formatDateTimeBR(o.createdAt)}
                  </p>
                </div>
                <span className="font-mono text-sm font-extrabold text-[#1B6B44]">
                  {formatBRL(o.totalCents)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </MerchantShell>
  );
}
