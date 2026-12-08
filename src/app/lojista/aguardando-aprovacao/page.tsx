/**
 * =============================================================================
 * src/app/lojista/aguardando-aprovacao/page.tsx — Bloqueio de Comércio Pendente
 * =============================================================================
 * Exibida sempre que um comerciante solicita cadastro em `/seja-parceiro` e
 * ainda não recebeu o aceite do administrador (regra de governança do PedeQuat).
 */

import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, ShieldAlert, Store as StoreIcon } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { getCurrentUser } from "@/lib/auth/guards";
import { storesRepo } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export default async function PendingMerchantApprovalPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");
  if (user.role !== "MERCHANT") redirect("/");

  const store = await storesRepo.findByOwnerId(user.id);
  if (store?.status === "APPROVED") {
    redirect("/lojista");
  }

  const isRejected = store?.status === "REJECTED";
  const isDisabled = store?.status === "DISABLED";

  return (
    <AppShell>
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
              isRejected || isDisabled
                ? "bg-rose-50 text-rose-600"
                : "bg-amber-50 text-[#F59E0B]"
            }`}
          >
            {isRejected || isDisabled ? (
              <ShieldAlert className="h-8 w-8" />
            ) : (
              <Clock className="h-8 w-8" />
            )}
          </div>

          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#1E293B]">
            {isDisabled
              ? "Loja temporariamente desativada"
              : isRejected
              ? "Solicitação não aprovada"
              : "Seu comércio está em análise"}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {isDisabled ? (
              <>
                A loja <strong>{store?.name ?? "sua loja"}</strong> foi
                desativada temporariamente pela administração do PedeQuat.
                {store?.rejectionReason && (
                  <span className="mt-2 block rounded-xl bg-slate-100 p-3 text-xs font-semibold text-slate-700">
                    Observação: {store.rejectionReason}
                  </span>
                )}
              </>
            ) : isRejected ? (
              <>
                A solicitação de{" "}
                <strong>{store?.name ?? "sua loja"}</strong> não foi aprovada
                neste momento.
                {store?.rejectionReason && (
                  <span className="mt-2 block rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                    Motivo informado: {store.rejectionReason}
                  </span>
                )}
              </>
            ) : (
              <>
                Recebemos o cadastro de{" "}
                <strong className="text-[#1B6B44]">
                  {store?.name ?? "sua loja"}
                </strong>
                ! Para manter a segurança e a confiança da comunidade de
                Quatipuru, todos os novos comércios passam pela validação do
                administrador do PedeQuat antes de entrar no ar.
              </>
            )}
          </p>

          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-left text-xs text-emerald-900">
            <p className="flex items-center gap-1.5 font-display font-extrabold text-[#1B6B44]">
              <StoreIcon className="h-4 w-4" />
              O que acontece agora?
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>
                O administrador do PedeQuat já foi notificado por e-mail com os
                dados da sua solicitação.
              </li>
              <li>
                Assim que seu comércio for aprovado, esta conta terá acesso
                liberado automaticamente ao painel <strong>/lojista</strong>.
              </li>
              <li>
                Enquanto isso, você pode continuar navegando normalmente como
                morador.
              </li>
            </ul>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/"
              className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[#1B6B44] font-display text-sm font-bold text-white hover:bg-[#145335]"
            >
              Voltar à vitrine
            </Link>
            <Link
              href="/lojista"
              className="flex min-h-12 flex-1 items-center justify-center rounded-xl border border-slate-200 font-display text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Verificar se já foi aprovado
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
