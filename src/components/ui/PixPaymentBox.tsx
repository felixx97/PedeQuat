"use client";

/**
 * =============================================================================
 * src/components/ui/PixPaymentBox.tsx — Cartão Interativo de Pagamento via Pix
 * =============================================================================
 * Renderiza o QR Code Pix oficial (padrão Banco Central BR Code / EMV) gerado
 * localmente no navegador + código "Pix Copia e Cola" já com o valor exato da
 * compra preenchido.
 *
 * Usado em dois momentos estratégicos:
 * 1. No Checkout (`/sacola`) quando o cliente escolhe Pix, já antecipando o QR
 *    Code e o código Copia e Cola com o total atualizado em tempo real.
 * 2. Na tela de confirmação / acompanhamento do pedido (`/pedidos/[codigo]`),
 *    já vinculando o código do pedido (`PEDEQUAT1088`) ao TxID do Pix.
 */

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, QrCode, ShieldCheck } from "lucide-react";
import { buildPixPayload } from "@/lib/pix";
import { formatBRL } from "@/lib/format";

interface PixPaymentBoxProps {
  /** Chave Pix cadastrada pela loja. */
  pixKey: string;
  /** Nome da loja recebedora. */
  storeName: string;
  /** Valor total da compra em centavos. */
  amountCents: number;
  /** Código do pedido (ex.: "#1088") usado no TxID quando disponível. */
  orderCode?: string;
  /** Modo compacto para exibir dentro do formulário de checkout. */
  compact?: boolean;
}

export function PixPaymentBox({
  pixKey,
  storeName,
  amountCents,
  orderCode,
  compact = false,
}: PixPaymentBoxProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  const txid = useMemo(() => {
    if (!orderCode) return "PEDEQUAT";
    return `PEDEQUAT${orderCode.replace(/[^A-Za-z0-9]/g, "")}`;
  }, [orderCode]);

  const pixPayload = useMemo(
    () =>
      buildPixPayload({
        pixKey,
        merchantName: storeName,
        merchantCity: "Quatipuru",
        amountCents,
        txid,
        description: orderCode ? `Pedido ${orderCode}` : "Compra PedeQuat",
      }),
    [pixKey, storeName, amountCents, txid, orderCode]
  );

  // Gera a imagem do QR Code 100% no cliente (rápido, offline e sem API externa)
  useEffect(() => {
    let active = true;
    if (!pixPayload) {
      setQrDataUrl(null);
      return;
    }

    QRCode.toDataURL(pixPayload, {
      width: compact ? 200 : 240,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0F172A",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [pixPayload, compact]);

  const copyText = async (text: string, kind: "payload" | "key") => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback para navegadores móveis mais antigos sem navigator.clipboard
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }

    if (kind === "payload") {
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 2600);
    } else {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2600);
    }
  };

  if (!pixPayload) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        Esta loja ainda não cadastrou uma chave Pix válida. Combine o pagamento
        diretamente com {storeName}.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B6B44] text-white">
            <QrCode className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-sm font-extrabold text-[#1E293B]">
              Pague com Pix {orderCode ? `• Pedido ${orderCode}` : ""}
            </p>
            <p className="text-[11px] font-semibold text-emerald-800">
              Recebedor: {storeName}
            </p>
          </div>
        </div>

        <span className="rounded-full bg-white px-3 py-1 font-mono text-sm font-extrabold text-[#1B6B44] shadow-2xs">
          {formatBRL(amountCents)}
        </span>
      </div>

      {/* QR Code centralizado para escanear com a câmera do banco */}
      <div className="mt-4 flex flex-col items-center">
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-3 shadow-xs">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt={`QR Code Pix de ${formatBRL(amountCents)} para ${storeName}`}
              className={compact ? "h-44 w-44" : "h-52 w-52"}
            />
          ) : (
            <div
              className={`${
                compact ? "h-44 w-44" : "h-52 w-52"
              } animate-pulse rounded-xl bg-slate-100`}
            />
          )}
        </div>
        <p className="mt-2 text-center text-[11px] text-emerald-900">
          Escaneie o QR Code no app do seu banco — o valor{" "}
          <strong>{formatBRL(amountCents)}</strong> já vai preenchido.
        </p>
      </div>

      {/* Pix Copia e Cola (BR Code completo com valor embutido) */}
      <div className="mt-4 space-y-2">
        <p className="font-display text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
          Pix Copia e Cola (com valor exato)
        </p>
        <div className="rounded-xl border border-emerald-200 bg-white p-2.5">
          <code className="block max-h-14 overflow-hidden break-all font-mono text-[10px] leading-relaxed text-slate-600 select-all">
            {pixPayload}
          </code>
        </div>
        <button
          type="button"
          onClick={() => copyText(pixPayload, "payload")}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1B6B44] px-4 font-display text-xs font-extrabold text-white shadow-xs transition hover:bg-[#145335] active:scale-[0.99]"
        >
          {copiedPayload ? (
            <>
              <Check className="h-4 w-4" />
              Código Pix Copia e Cola copiado!
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              Copiar código Pix Copia e Cola ({formatBRL(amountCents)})
            </>
          )}
        </button>
      </div>

      {/* Chave Pix direta como alternativa secundária */}
      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-white/80 px-3 py-2 text-[11px]">
        <div className="min-w-0">
          <span className="font-semibold text-slate-500">Chave Pix direta: </span>
          <code className="font-mono font-bold text-[#1E293B]">{pixKey}</code>
        </div>
        <button
          type="button"
          onClick={() => copyText(pixKey, "key")}
          className="shrink-0 font-display font-bold text-[#1B6B44] hover:underline"
        >
          {copiedKey ? "Copiada!" : "Copiar chave"}
        </button>
      </div>

      <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-emerald-800">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        Pagamento direto para a loja, sem taxas extras. Mostre ou envie o
        comprovante ao entregador/lojista.
      </p>
    </div>
  );
}
