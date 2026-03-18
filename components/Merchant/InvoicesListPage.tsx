'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase' 
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'

// Type local étendu pour inclure les données du client
interface Invoice {
  id: string
  invoice_number: string
  client_id: number  // CHANGÉ: string → number (pour bigint)
  merchant_id: number
  date: string
  due_date: string
  items: any[]
  total_ht: number
  tva_rate: number
  total_ttc: number
  status: 'draft' | 'pending' | 'paid' | 'cancelled'
  payment_method?: string
  payment_date?: string
  notes?: string
  created_at: string
  updated_at: string
  // Jointure manuelle
  clients?: {
    name: string
    phone: string
    email: string
    city?: string
    address?: string
  }
}

interface InvoicesListPageProps {
  merchantId: string
  refreshKey?: number
  hideHeader?: boolean
}

export default function InvoicesListPage({ merchantId, refreshKey, hideHeader }: InvoicesListPageProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [companyInfo, setCompanyInfo] = useState<any>(null)
  const [emailSending, setEmailSending] = useState(false)
  
  const [viewInvoiceModalOpen, setViewInvoiceModalOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)

  useEffect(() => {
    if (merchantId) {
      fetchData()
    }
  }, [merchantId, refreshKey])

  useEffect(() => {
    if (!merchantId) return
    ;(async () => {
      try {
        const { data } = await supabase.from('merchants').select('*').eq('id', merchantId).single()
        if (data) setCompanyInfo(data)
      } catch {}
    })()
  }, [merchantId])

  const normalizeOrderRef = (raw: string) => {
    const value = String(raw || '').trim()
    if (!value) return 'CMD-0000'
    if (/^cmd-\d{4}$/i.test(value) || /^CMD-\d{4}$/i.test(value)) return value.toUpperCase()
    const digits = value.replace(/\D/g, '')
    if (!digits) return 'CMD-0000'
    return `CMD-${digits.slice(-4).padStart(4, '0')}`
  }

  const openInvoicePrintWindow = (invoice: Invoice) => {
    const w = window.open('', '_blank')
    if (!w) return

    const companyName = companyInfo?.company_name || companyInfo?.name || 'Entreprise'
    const companyEmail = companyInfo?.company_email || companyInfo?.email || ''
    const companyPhone = companyInfo?.company_phone || companyInfo?.phone || ''
    const companyAddress = companyInfo?.company_address || companyInfo?.address || ''
    const companyCity = companyInfo?.company_city || companyInfo?.city || ''

    const clientName = invoice.clients?.name || 'Client'
    const clientCity = invoice.clients?.city || ''
    const clientPhone = invoice.clients?.phone || ''
    const clientEmail = invoice.clients?.email || ''
    const clientAddress = invoice.clients?.address || ''

    const items = Array.isArray(invoice?.items) ? invoice.items : []
    const totalHT = Number((invoice as any)?.total_ht ?? 0)
    const tvaRate = Number((invoice as any)?.tva_rate ?? 0)
    const tvaAmount = totalHT * (tvaRate / 100)
    const totalTTC = Number((invoice as any)?.total_ttc ?? totalHT + tvaAmount)

    const fiscalLine = [
      companyInfo?.rc ? `RC: ${companyInfo.rc}` : '',
      companyInfo?.nif ? `NIF: ${companyInfo.nif}` : '',
      companyInfo?.nis ? `NIS: ${companyInfo.nis}` : '',
      companyInfo?.ai ? `AI: ${companyInfo.ai}` : '',
    ].filter(Boolean).join(' • ')
    const orderRef = normalizeOrderRef(String((invoice as any)?.order_group_id || ''))

    const htmlRows = items.map((item: any) => {
      const qty = Number(item.quantity || 0)
      const price = Number(item.price || 0)
      const line = qty * price
      return `
        <tr>
          <td class="desc">${String(item.name || '').replaceAll('<', '&lt;')}</td>
          <td class="qty">${qty}</td>
          <td class="unit">${price.toFixed(2)} DA</td>
          <td class="total">${line.toFixed(2)} DA</td>
        </tr>
      `
    }).join('')

    w.document.write(`
      <html>
        <head>
          <title>Facture ${String(invoice?.invoice_number || '').replaceAll('<', '&lt;')}</title>
          <meta charset="utf-8" />
          <style>
            :root { --ink:#0f172a; --muted:#475569; --line:#e2e8f0; --brand:#4f46e5; --bg:#ffffff; }
            * { box-sizing: border-box; }
            body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial; color:var(--ink); background:var(--bg); }
            .wrap { max-width: 980px; margin: 32px auto; background:white; border:1px solid var(--line); border-radius: 16px; overflow:hidden; box-shadow: 0 10px 30px rgba(15,23,42,.06); }
            .topbar { display:flex; justify-content: space-between; align-items:center; padding: 18px 22px; border-bottom:1px solid var(--line); background: linear-gradient(90deg, rgba(79,70,229,.08), rgba(255,255,255,0)); }
            .btn { background: var(--brand); color:white; border:none; padding:10px 14px; border-radius: 10px; font-weight: 700; cursor:pointer; }
            .content { padding: 22px; }
            .h1 { font-size: 22px; font-weight: 900; letter-spacing:.08em; text-transform: uppercase; }
            .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; color: var(--brand); font-weight: 800; }
            .grid { display:grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 16px; }
            .card { border: 1px solid var(--line); border-radius: 14px; padding: 14px; background: #fff; }
            .label { font-size: 11px; font-weight: 800; letter-spacing:.12em; text-transform: uppercase; color: var(--muted); }
            .value { margin-top: 6px; font-weight: 800; }
            table { width:100%; border-collapse: collapse; margin-top: 18px; }
            th { text-align:left; font-size: 11px; letter-spacing:.12em; text-transform: uppercase; color: var(--muted); padding: 12px 10px; border-bottom: 1px solid var(--line); }
            td { padding: 12px 10px; border-bottom: 1px solid #f1f5f9; }
            td.qty, td.unit, td.total { text-align:right; white-space: nowrap; font-variant-numeric: tabular-nums; }
            .totals { display:flex; justify-content: flex-end; margin-top: 18px; }
            .totalsBox { width: 340px; border: 1px solid var(--line); border-radius: 14px; padding: 14px; background: #f8fafc; }
            .row { display:flex; justify-content: space-between; padding: 6px 0; color: var(--muted); font-weight: 700; }
            .row strong { color: var(--ink); }
            .grand { border-top:1px solid var(--line); margin-top: 8px; padding-top: 10px; color: var(--ink); font-size: 18px; }
            .foot { margin-top: 18px; padding-top: 12px; border-top: 1px dashed var(--line); color: var(--muted); font-size: 12px; display:flex; justify-content:space-between; gap:16px; }
            .sign { border:1px solid var(--line); border-radius: 12px; padding: 12px; min-height: 68px; color: var(--muted); background:#fff; }
            @media print { body { background: white; } .wrap { box-shadow: none; margin: 0; border:none; border-radius:0; } .no-print { display:none; } }
          </style>
        </head>
        <body>
          <div class="wrap">
            <div class="topbar no-print">
              <div class="h1">Facture</div>
              <button class="btn" onclick="window.print()">Imprimer</button>
            </div>
            <div class="content">
              <div style="display:flex; justify-content:space-between; gap:16px; align-items:flex-start;">
                <div>
                  <div class="h1">FACTURE</div>
                  <div class="mono" style="margin-top:8px;">${String(invoice?.invoice_number || '').replaceAll('<', '&lt;')}</div>
                  <div style="margin-top:8px; color:var(--muted); font-size:12px;">Commande: ${String(orderRef).replaceAll('<', '&lt;')}</div>
                </div>
                <div style="text-align:right;">
                  <div style="font-weight:900;">${String(companyName).replaceAll('<', '&lt;')}</div>
                  <div style="color:var(--muted); font-size:12px; margin-top:6px;">
                    ${[companyAddress, companyCity].filter(Boolean).map((v: string) => String(v).replaceAll('<', '&lt;')).join('<br/>')}
                  </div>
                  <div style="color:var(--muted); font-size:12px; margin-top:6px;">
                    ${[companyPhone, companyEmail].filter(Boolean).map((v: string) => String(v).replaceAll('<', '&lt;')).join(' • ')}
                  </div>
                  ${fiscalLine ? `<div style="color:var(--muted); font-size:12px; margin-top:8px;">${String(fiscalLine).replaceAll('<', '&lt;')}</div>` : ''}
                </div>
              </div>

              <div class="grid">
                <div class="card">
                  <div class="label">Destinataire</div>
                  <div class="value">${String(clientName).replaceAll('<', '&lt;')}</div>
                  <div style="color:var(--muted); font-size:12px; margin-top:6px;">
                    ${[clientAddress, clientCity].filter(Boolean).map((v: string) => String(v).replaceAll('<', '&lt;')).join('<br/>')}
                  </div>
                  <div style="color:var(--muted); font-size:12px; margin-top:6px;">
                    ${[clientPhone, clientEmail].filter(Boolean).map((v: string) => String(v).replaceAll('<', '&lt;')).join(' • ')}
                  </div>
                </div>
                <div class="card">
                  <div class="label">Dates</div>
                  <div style="margin-top:6px; display:flex; justify-content:space-between; font-size:12px; color:var(--muted); font-weight:800;">
                    <span>Emission</span><span>${String((invoice as any)?.date || '').replaceAll('<', '&lt;')}</span>
                  </div>
                  <div style="margin-top:6px; display:flex; justify-content:space-between; font-size:12px; color:var(--muted); font-weight:800;">
                    <span>Echeance</span><span>${String((invoice as any)?.due_date || '').replaceAll('<', '&lt;')}</span>
                  </div>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th style="text-align:right;">Qté</th>
                    <th style="text-align:right;">PU</th>
                    <th style="text-align:right;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${htmlRows || `<tr><td class="desc" colspan="4" style="color:var(--muted);">Aucune ligne</td></tr>`}
                </tbody>
              </table>

              <div class="totals">
                <div class="totalsBox">
                  <div class="row"><span>Total HT</span><strong>${totalHT.toFixed(2)} DA</strong></div>
                  <div class="row"><span>TVA (${tvaRate.toFixed(0)}%)</span><strong>${tvaAmount.toFixed(2)} DA</strong></div>
                  <div class="row grand"><span>Total TTC</span><strong style="color:var(--brand);">${totalTTC.toFixed(2)} DA</strong></div>
                  ${tvaRate === 0 ? `<div style="margin-top:10px; font-size:12px; color:var(--muted); font-weight:800;">Non assujetti à la TVA</div>` : ''}
                </div>
              </div>

              <div class="foot">
                <div>Merci pour votre confiance.</div>
                <div class="sign">Signature / Cachet</div>
              </div>
            </div>
          </div>
        </body>
      </html>
    `)

    w.document.close()
  }

  const escapeHtml = (value: any) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')

  const getApiBaseUrl = () => {
    if (typeof window === 'undefined') return ''
    const stored = String(window.localStorage.getItem('app_api_base_url') || '').trim()
    const env = String((process as any)?.env?.NEXT_PUBLIC_APP_URL || '').trim()
    const base = stored || env
    return base ? base.replace(/\/$/, '') : ''
  }

  const sendInvoiceByEmail = async (invoice: Invoice) => {
    const to = String(invoice?.clients?.email || '').trim()
    if (!to) {
      alert('Email du laboratoire manquant. Ajoutez-le dans la fiche laboratoire.')
      return
    }

    const companyName = String(companyInfo?.company_name || companyInfo?.name || 'Fournisseur').trim()
    const replyTo = String(companyInfo?.company_email || companyInfo?.email || '').trim() || undefined

    const items = Array.isArray(invoice?.items) ? invoice.items : []
    const totalHT = Number((invoice as any)?.total_ht ?? 0)
    const tvaRate = Number((invoice as any)?.tva_rate ?? 0)
    const tvaAmount = totalHT * (tvaRate / 100)
    const totalTTC = Number((invoice as any)?.total_ttc ?? totalHT + tvaAmount)

    const rows = items
      .map((item: any) => {
        const qty = Number(item?.quantity || 0)
        const price = Number(item?.price || 0)
        const line = qty * price
        return `
          <tr>
            <td style="padding:10px 12px; border-bottom:1px solid #e2e8f0;">${escapeHtml(item?.name || '')}</td>
            <td style="padding:10px 12px; border-bottom:1px solid #e2e8f0; text-align:right;">${qty}</td>
            <td style="padding:10px 12px; border-bottom:1px solid #e2e8f0; text-align:right;">${price.toFixed(2)} DA</td>
            <td style="padding:10px 12px; border-bottom:1px solid #e2e8f0; text-align:right; font-weight:700;">${line.toFixed(2)} DA</td>
          </tr>
        `
      })
      .join('')

    const clientName = String(invoice?.clients?.name || 'Client')

    const html = `
      <div style="font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial; color:#0f172a;">
        <div style="max-width:760px;margin:0 auto;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
          <div style="padding:18px 18px;background:#f8fafc;border-bottom:1px solid #e2e8f0;">
            <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
              <div>
                <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#64748b;font-weight:800;">Facture</div>
                <div style="margin-top:6px;font-size:20px;font-weight:900;">${escapeHtml(invoice?.invoice_number || '')}</div>
                <div style="margin-top:6px;color:#475569;font-size:12px;">Destinataire: ${escapeHtml(clientName)}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:900;">${escapeHtml(companyName)}</div>
                ${replyTo ? `<div style="margin-top:6px;color:#475569;font-size:12px;">${escapeHtml(replyTo)}</div>` : ''}
              </div>
            </div>
          </div>

          <div style="padding:18px;">
            <table style="width:100%;border-collapse:collapse;">
              <thead>
                <tr>
                  <th style="text-align:left;padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#64748b;">Description</th>
                  <th style="text-align:right;padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#64748b;">Qté</th>
                  <th style="text-align:right;padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#64748b;">PU</th>
                  <th style="text-align:right;padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#64748b;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${rows || `<tr><td colspan="4" style="padding:10px 12px;color:#64748b;">Aucune ligne</td></tr>`}
              </tbody>
            </table>

            <div style="margin-top:14px;display:flex;justify-content:flex-end;">
              <div style="width:100%;max-width:320px;border:1px solid #e2e8f0;border-radius:12px;padding:12px;background:#ffffff;">
                <div style="display:flex;justify-content:space-between;color:#475569;font-weight:800;font-size:12px;"><span>Total HT</span><span>${totalHT.toFixed(2)} DA</span></div>
                <div style="margin-top:6px;display:flex;justify-content:space-between;color:#475569;font-weight:800;font-size:12px;"><span>TVA (${tvaRate.toFixed(0)}%)</span><span>${tvaAmount.toFixed(2)} DA</span></div>
                <div style="margin-top:8px;padding-top:10px;border-top:1px dashed #e2e8f0;display:flex;justify-content:space-between;font-weight:900;"><span>Total TTC</span><span style="color:#4f46e5;">${totalTTC.toFixed(2)} DA</span></div>
                ${tvaRate === 0 ? `<div style="margin-top:10px;font-size:12px;color:#64748b;font-weight:800;">Non assujetti à la TVA</div>` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    `

    try {
      setEmailSending(true)
      const base = getApiBaseUrl()
      const url = base ? `${base}/api/mail/send` : '/api/mail/send'
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to,
          subject: `Facture ${String(invoice?.invoice_number || '').trim()}`,
          html,
          replyTo,
          fromName: companyName || undefined,
          merchantId: String(merchantId),
          sender: 'merchant',
        }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) throw new Error(json?.error || 'Envoi email échoué')
      alert('✅ Facture envoyée par email')
    } catch (e: any) {
      console.error('Send invoice email failed', e)
      if (String(e?.message || '').toLowerCase().includes('failed to fetch')) {
        const base = getApiBaseUrl()
        alert(
          `❌ Serveur email/API indisponible.\n\n` +
            `- Lance le serveur (npm run dev) si tu es en local.\n` +
            `- Ou configure l’URL serveur dans Paramètres → Emails & notifications.\n\n` +
            `URL: ${base || '(relative /api)'}\n`
        )
      } else {
        alert(e?.message || '❌ Impossible d’envoyer la facture par email')
      }
    } finally {
      setEmailSending(false)
    }
  }

  const fetchData = async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      // 1. Récupérer les factures
      let invData: any[] | null = null
      let invError: any = null

      const merchantIdNumber = Number(String(merchantId).trim())
      const merchantIdBigint = Number.isFinite(merchantIdNumber) ? merchantIdNumber : null
      if (merchantIdBigint === null) throw new Error('merchantId invalide (doit être numérique)')

      const primary = await supabase
        .from('invoices')
        .select('*')
        .eq('merchant_id', merchantIdBigint)
        .order('created_at', { ascending: false })

      if (!primary.error) {
        invData = primary.data || []
      } else {
        invError = primary.error
      }

      if (invError) throw invError

      // 2. Récupérer les clients
      const { data: cliData, error: cliError } = await supabase
        .from('clients')
        .select('id, name, phone, email, city, address')
        .eq('merchant_id', merchantId)

      if (cliError) throw cliError

      // 3. Fusionner les données (supporte schémas: client_id bigint ou uuid).
      const mergedData = (invData || []).map(inv => {
        const rawClientId = (inv as any)?.client_id
        const rawText = rawClientId === null || rawClientId === undefined ? '' : String(rawClientId).trim()
        const numericClientId = rawText && /^\d+$/.test(rawText) ? Number(rawText) : null

        // Fallback: if we couldn't store `client_id` because of uuid mismatch,
        // we store the numeric id in notes as `#client_num:123`.
        const notes = String((inv as any)?.notes || '')
        const match = notes.match(/#client_num:(\d+)/)
        const clientIdFromNotes = match?.[1] ? Number(match[1]) : null

        const candidateId = numericClientId ?? clientIdFromNotes

        return {
          ...inv,
          client_id: candidateId ?? rawClientId,
          clients: candidateId !== null
            ? cliData?.find(c => String(c.id) === String(candidateId))
            : undefined
        }
      })

      setInvoices(mergedData)
      
    } catch (error: any) {
      console.error('Fetch error:', error)
      setErrorMsg(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!merchantId) return

    const channel = supabase
      .channel(`invoices-${merchantId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'invoices',
        filter: `merchant_id=eq.${merchantId}`,
      }, () => {
        fetchData()
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'invoices',
        filter: `merchant_id=eq.${merchantId}`,
      }, () => {
        fetchData()
      })
      .subscribe()

    return () => { supabase.removeChannel(channel).catch(console.error) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchantId])

  // --- Fonctions Utilitaires ---
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('fr-DZ', {
      style: 'currency',
      currency: 'DZD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(value || 0)
  }

  const formatDate = (date: string) => {
    if (!date) return '-'
    try {
      return new Date(date).toLocaleDateString('fr-FR')
    } catch {
      return '-'
    }
  }

  const getStatusBadge = (status: string) => {
    const config: Record<string, { bg: string; text: string; label: string }> = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Brouillon' },
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'En attente' },
      paid: { bg: 'bg-green-100', text: 'text-green-700', label: 'Payée' },
      cancelled: { bg: 'bg-red-100', text: 'text-red-700', label: 'Annulée' }
    }
    const s = config[status] || config.draft
    return <span className={`px-3 py-1 rounded-full text-xs font-bold ${s.bg} ${s.text}`}>{s.label}</span>
  }

  const handleMarkAsPaid = async (id: string) => {
    if (!confirm('Confirmer le paiement ?')) return
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ 
          status: 'paid', 
          payment_date: new Date().toISOString() 
        })
        .eq('id', id)
      
      if (error) throw error
      
      await fetchData()
      setViewInvoiceModalOpen(false)
    } catch (e: any) { 
      alert(e.message) 
    }
  }

  // --- Filtrage ---
  const filteredInvoices = invoices.filter(inv => 
    inv.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.clients?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (loading) {
    return <div className="p-20 text-center animate-pulse text-gray-500">Chargement des factures...</div>
  }

  return (
    <div className="space-y-6 p-4">
      <div className={`flex ${hideHeader ? 'justify-end' : 'justify-between'} items-center`}>
        {!hideHeader && (
          <h2 className="text-2xl font-bold text-gray-800">Facturation</h2>
        )}
        <input 
          type="text" 
          placeholder="Rechercher par n° ou medecin..." 
          className="border p-2 rounded-lg w-64 outline-none focus:ring-2 focus:ring-blue-500"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="p-4 text-sm font-semibold text-gray-600">N° Facture</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Laboratoire</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Date</th>
              <th className="p-4 text-sm font-semibold text-gray-600 text-right">Total</th>
              <th className="p-4 text-sm font-semibold text-gray-600">Statut</th>
              <th className="p-4 text-sm font-semibold text-gray-600 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500">
                  Aucune facture trouvée
                </td>
              </tr>
            ) : (
              filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-gray-50">
                  <td className="p-4 font-medium text-blue-600">{inv.invoice_number}</td>
                  <td className="p-4 font-semibold">{inv.clients?.name || 'Laboratoire inconnu'}</td>
                  <td className="p-4 text-gray-500 text-sm">{formatDate(inv.date)}</td>
                  <td className="p-4 text-right font-bold">{formatCurrency((inv as any)?.total_ht ?? (inv as any)?.total_ttc ?? 0)}</td>
                  <td className="p-4">{getStatusBadge(inv.status)}</td>
                  <td className="p-4 text-right">
                    <button 
                      onClick={() => { setSelectedInvoice(inv); setViewInvoiceModalOpen(true); }}
                      className="text-blue-600 hover:text-blue-800 hover:underline text-sm font-medium"
                    >
                      Voir détails
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Détails */}
      <Modal 
        isOpen={viewInvoiceModalOpen} 
        onClose={() => setViewInvoiceModalOpen(false)} 
        title="Détails de la Facture"
      >
        {selectedInvoice && (
          <div className="space-y-5 text-gray-900">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 border-b pb-4">
              <div className="md:col-span-2">
                <div className="text-xs uppercase tracking-widest text-gray-700">Facture</div>
                <div className="font-mono font-black text-xl text-gray-900">{selectedInvoice.invoice_number}</div>
                <div className="mt-2 text-sm text-gray-800">
                  Commande: <span className="font-mono font-semibold text-gray-900">{normalizeOrderRef(String((selectedInvoice as any)?.order_group_id || ''))}</span>
                </div>
              </div>
              <div className="md:text-right">
                <div className="text-xs uppercase tracking-widest text-gray-700">Statut</div>
                <div className="mt-1">{getStatusBadge(selectedInvoice.status)}</div>
                <div className="mt-2 text-sm text-gray-800">Emission: <span className="font-semibold text-gray-900">{formatDate(selectedInvoice.date)}</span></div>
                <div className="text-sm text-gray-800">Echeance: <span className="font-semibold text-gray-900">{formatDate(selectedInvoice.due_date)}</span></div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="border rounded-xl p-4 bg-white">
                <div className="text-xs uppercase tracking-widest text-gray-700">Medecin</div>
                <div className="mt-1 font-bold text-lg text-gray-900">{selectedInvoice.clients?.name || 'Non specifie'}</div>
                {(selectedInvoice.clients?.address || selectedInvoice.clients?.city) && (
                  <div className="mt-2 text-sm text-gray-800">
                    {[selectedInvoice.clients?.address, selectedInvoice.clients?.city].filter(Boolean).join(', ')}
                  </div>
                )}
                <div className="mt-2 text-sm text-gray-800">
                  {selectedInvoice.clients?.phone ? <div>Tel: <span className="font-semibold text-gray-900">{selectedInvoice.clients.phone}</span></div> : null}
                  {selectedInvoice.clients?.email ? <div>Email: <span className="font-semibold text-gray-900">{selectedInvoice.clients.email}</span></div> : null}
                </div>
              </div>

              <div className="border rounded-xl p-4 bg-white">
                <div className="text-xs uppercase tracking-widest text-gray-700">Paiement</div>
                <div className="mt-2 text-sm text-gray-800">
                  Methode: <span className="font-semibold text-gray-900">{selectedInvoice.payment_method || '-'}</span>
                </div>
                <div className="text-sm text-gray-800">
                  Date paiement: <span className="font-semibold text-gray-900">{selectedInvoice.payment_date ? formatDate(selectedInvoice.payment_date) : '-'}</span>
                </div>
                {selectedInvoice.notes && (
                  <div className="mt-3 text-sm text-gray-800">
                    Notes: <span className="text-gray-900">{selectedInvoice.notes}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="border rounded-xl overflow-hidden bg-white">
              <div className="px-4 py-3 border-b bg-gray-50">
                <div className="text-xs uppercase tracking-widest text-gray-700 font-bold">Details</div>
              </div>
              <div className="overflow-auto">
                <table className="w-full text-left">
                  <thead className="bg-white border-b">
                    <tr>
                      <th className="p-3 text-xs font-bold uppercase tracking-wider text-gray-700">Article</th>
                      <th className="p-3 text-xs font-bold uppercase tracking-wider text-gray-700 text-right">Qte</th>
                      <th className="p-3 text-xs font-bold uppercase tracking-wider text-gray-700 text-right">PU</th>
                      <th className="p-3 text-xs font-bold uppercase tracking-wider text-gray-700 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(selectedInvoice.items || []).length === 0 ? (
                      <tr><td className="p-4 text-sm text-gray-800" colSpan={4}>Aucune ligne</td></tr>
                    ) : (
                      (selectedInvoice.items || []).map((item: any, i: number) => (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="p-3 text-sm font-semibold text-gray-900">{String(item?.name || '')}</td>
                          <td className="p-3 text-sm text-right text-gray-900">{Number(item?.quantity || 0)}</td>
                          <td className="p-3 text-sm text-right text-gray-900">{formatCurrency(Number(item?.price || 0))}</td>
                          <td className="p-3 text-sm text-right font-bold text-gray-900">{formatCurrency(Number(item?.price || 0) * Number(item?.quantity || 0))}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t bg-gray-50 flex justify-end">
                <div className="w-full max-w-xs">
                  <div className="flex justify-between text-sm text-gray-800">
                    <span>Total</span>
                    <span className="font-black text-gray-900">{formatCurrency((selectedInvoice as any)?.total_ht ?? (selectedInvoice as any)?.total_ttc ?? 0)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <div className="text-sm text-gray-800">
                ID: <span className="font-mono text-gray-900">{selectedInvoice.id}</span>
              </div>
              <div className="space-x-2">
                {selectedInvoice.status !== 'paid' && (
                  <Button variant="success" onClick={() => handleMarkAsPaid(selectedInvoice.id)}>
                    Marquer comme payee
                  </Button>
                )}
                <Button
                  variant="secondary"
                  loading={emailSending}
                  onClick={() => sendInvoiceByEmail(selectedInvoice)}
                >
                  Envoyer par email
                </Button>
                <Button variant="outline" onClick={() => openInvoicePrintWindow(selectedInvoice)}>
                  Imprimer facture
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
