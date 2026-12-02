"use client";

import SearchBar from "@/components/SearchBar";
import StatusBadge from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Quotation } from "@/types";
import { ArrowRight, Copy, Eye, FileText, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

export default function QuotationsPage() {
  const router = useRouter();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [convertTarget, setConvertTarget] = useState<Quotation | null>(null);
  const [convertAdvance, setConvertAdvance] = useState("");
  const [convertError, setConvertError] = useState("");
  const [converting, setConverting] = useState(false);

  const fetchQuotations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (status) params.set("status", status);
      const res = await fetch("/api/quotations?" + params.toString());
      setQuotations(await res.json());
    } finally { setLoading(false); }
  }, [search, status]);

  useEffect(() => { fetchQuotations(); }, [fetchQuotations]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this quotation?")) return;
    await fetch("/api/quotations/" + id, { method: "DELETE" });
    fetchQuotations();
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch("/api/quotations/" + id);
    const q = await res.json();
    const newRes = await fetch("/api/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: q.customerId ?? null,
        date: new Date().toISOString(),
        note: q.note ?? "",
        status: "Draft",
        items: (q.items ?? []).map((i: any) => ({
          productId: i.productId ?? undefined,
          name: i.name,
          description: i.description ?? "",
          category: i.category ?? "General",
          quantity: i.quantity,
          unitPrice: i.unitPrice,
            zeroPriceLabel: i.zeroPriceLabel ?? "Free",
          discount: i.discount,
          warranty: i.warranty ?? "",
        })),
      }),
    });
    if (newRes.ok) {
      const created = await newRes.json();
      router.push("/quotations/" + created.id + "/edit");
    }
  };

  const openConvert = (q: Quotation) => {
    setConvertAdvance("");
    setConvertError("");
    setConvertTarget(q);
  };

  const handleConvertConfirm = async () => {
    if (!convertTarget) return;
    const advance = convertAdvance.trim() === "" ? 0 : parseFloat(convertAdvance);
    if (convertAdvance.trim() !== "" && (isNaN(advance) || advance < 0)) {
      setConvertError("Enter a valid advance amount.");
      return;
    }
    if (advance > convertTarget.grandTotal) {
      setConvertError("Advance payment cannot exceed the invoice total.");
      return;
    }
    setConverting(true);
    setConvertError("");
    try {
      const settings = await fetch("/api/settings").then(r => r.json());
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: convertTarget.customerId || null,
          date: new Date().toISOString(),
          note: settings.defaultInvoiceNote ?? "",
          status: "Unpaid",
          advancePaid: advance,
          quotationId: convertTarget.id,
          items: (convertTarget.items ?? []).map(i => ({
            productId: i.productId || undefined,
            name: i.name,
            description: i.description || undefined,
            category: i.category || "General",
            quantity: i.quantity ?? 1,
            unitPrice: i.unitPrice ?? 0,
            zeroPriceLabel: i.zeroPriceLabel ?? "Free",
            discount: i.discount ?? 0,
            warranty: i.warranty || undefined,
          })),
        }),
      });
      if (res.ok) {
        const invoice = await res.json();
        toast.success("Invoice created successfully!", {
          description: `${convertTarget.quotationNumber} → ${invoice.invoiceNumber}`,
          duration: 4000,
        });
        setConvertTarget(null);
        router.push("/invoices/" + invoice.id);
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error("Failed to create invoice", {
          description: err.error ?? "Please try again.",
        });
      }
    } catch {
      toast.error("Something went wrong", { description: "Check your connection and try again." });
    } finally {
      setConverting(false);
    }
  };

  const STATUSES = ["", "Draft", "Sent", "Accepted", "Rejected"];

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Quotations</h2>
          <p className="text-sm text-gray-500">{quotations.length} total</p>
        </div>
        <Link href="/quotations/new">
          <Button className="gap-2"><Plus className="h-4 w-4" /> New Quotation</Button>
        </Link>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="flex-1 min-w-[200px]">
          <SearchBar value={search} onChange={setSearch} placeholder="Search quotations..." />
        </div>
        <select
          value={status}
          onChange={e => setStatus(e.target.value)}
          className="h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          {STATUSES.filter(Boolean).map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-400">Loading...</div>
          ) : quotations.length === 0 ? (
            <div className="p-8 text-center text-gray-400">No quotations found.</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Number</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Date</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {quotations.map((q) => (
                  <tr key={q.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <Link href={"/quotations/" + q.id} className="font-medium text-blue-600 hover:underline">{q.quotationNumber}</Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <p>{q.customer?.name}</p>
                      <p className="text-xs text-gray-400">{q.customer?.mobile}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-500 hidden md:table-cell text-xs">{formatDate(q.date)}</td>
                    <td className="px-4 py-3 text-right font-medium text-gray-800">{formatCurrency(q.grandTotal)}</td>
                    <td className="px-4 py-3 text-center"><StatusBadge status={q.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <Link href={"/quotations/" + q.id}><Button variant="ghost" size="icon" title="View"><Eye className="h-3.5 w-3.5" /></Button></Link>
                        <Link href={"/quotations/" + q.id + "/edit"}><Button variant="ghost" size="icon" title="Edit"><Pencil className="h-3.5 w-3.5" /></Button></Link>
                        <Button variant="ghost" size="icon" title="Duplicate" onClick={() => handleDuplicate(q.id)}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Link href={"/quotations/" + q.id + "/advance"}><Button variant="ghost" size="icon" title="Advance Receipt"><Receipt className="h-3.5 w-3.5" /></Button></Link>
                        <Button variant="ghost" size="icon" title="Convert to Invoice" onClick={() => openConvert(q)}>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" title="Delete" onClick={() => handleDelete(q.id)} className="text-red-400 hover:text-red-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Convert to Invoice confirmation dialog */}
      <Dialog open={!!convertTarget} onOpenChange={open => { if (!open) { setConvertTarget(null); setConvertError(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-gray-900">
              <FileText className="h-5 w-5 text-blue-600" />
              Convert to Invoice
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-3">
            <p className="text-sm text-gray-600">
              This will create a new invoice from quotation{" "}
              <span className="font-semibold text-gray-900">{convertTarget?.quotationNumber}</span>.
            </p>
            {convertTarget?.customer?.name && (
              <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-sm text-blue-800">
                <span className="font-medium">Customer:</span> {convertTarget.customer.name}
              </div>
            )}
            <div className="rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 text-sm text-gray-700 flex justify-between">
              <span>Total amount</span>
              <span className="font-semibold">{convertTarget ? formatCurrency(convertTarget.grandTotal) : ""}</span>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-700">Advance already paid (LKR)</label>
              <input
                type="number" min="0" step="0.01"
                value={convertAdvance}
                onChange={e => setConvertAdvance(e.target.value)}
                placeholder="0.00 — leave blank if none"
                className="w-full h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {convertTarget && (parseFloat(convertAdvance) || 0) > 0 && (
                <p className="text-xs">
                  <span className="text-green-600 font-medium">Advance {formatCurrency(parseFloat(convertAdvance) || 0)}</span>
                  <span className="text-gray-400 mx-1">·</span>
                  <span className="text-orange-600 font-medium">Remaining {formatCurrency(Math.max(0, convertTarget.grandTotal - (parseFloat(convertAdvance) || 0)))}</span>
                </p>
              )}
            </div>
            {convertError && <p className="text-sm text-red-500">{convertError}</p>}
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <Button variant="outline" onClick={() => setConvertTarget(null)} disabled={converting}>
              Cancel
            </Button>
            <Button onClick={handleConvertConfirm} disabled={converting} className="gap-2 bg-blue-600 hover:bg-blue-700">
              {converting ? (
                <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />Converting...</>
              ) : (
                <><ArrowRight className="h-4 w-4" />Create Invoice</>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
