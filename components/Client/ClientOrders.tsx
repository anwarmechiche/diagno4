'use client'

import { useState } from 'react'
import { Product, Client, MerchantSettings, Order } from '@/utils/supabase/types'
import { Package, Calendar, Clock, Eye, X, Printer } from 'lucide-react'

interface OrderDetails {
  groupId: string
  date: string
  status: string
  orders: Order[]
  totalAmount: number
  merchantInfo?: MerchantSettings
  clientInfo: Client
}

interface ClientOrdersProps {
  orderGroups: Array<{
    id: string
    date: string
    status: string
    orders: Order[]
  }>
  products: Product[]
  client: Client
  merchantSettings: MerchantSettings | null
  formatCurrency: (value: number) => string
  onOpenOrderDetails: (group: any) => void
  selectedOrder: OrderDetails | null
  showOrderDetails: boolean
  onCloseOrderDetails: () => void
  onGeneratePDF: (orderDetails: OrderDetails) => void
}

export default function ClientOrders({
  orderGroups,
  products,
  client,
  merchantSettings,
  formatCurrency,
  onOpenOrderDetails,
  selectedOrder,
  showOrderDetails,
  onCloseOrderDetails,
  onGeneratePDF
}: ClientOrdersProps) {
  const normalizeOrderRef = (raw: string) => {
    const value = String(raw || '').trim()
    if (!value) return 'CMD-0000'
    if (/^cmd-\d{4}$/i.test(value) || /^CMD-\d{4}$/i.test(value)) return value.toUpperCase()
    const digits = value.replace(/\D/g, '')
    if (!digits) return 'CMD-0000'
    return `CMD-${digits.slice(-4).padStart(4, '0')}`
  }

  return (
    <div className="space-y-6">
      {orderGroups.length === 0 ? (
        <div className="text-center py-16 text-slate-400 bg-slate-50 dark:bg-[#050505] rounded-3xl border dark:border-[#1f1f1f]">
          <Package className="w-16 h-16 mx-auto mb-4 opacity-50" />
          <p className="text-lg font-bold mb-2">Aucune commande</p>
        </div>
      ) : (
        orderGroups.map((group) => {
          const date = new Date(group.date)
          const rawRef = String(group.id || '')
          const displayRef = normalizeOrderRef(rawRef)
          const totalAmount = group.orders.reduce((sum, order) => {
            const product = products.find(p => String(p.id) === String(order.product_id))
            return sum + (product?.price || 0) * order.quantity
          }, 0)
          
          return (
            <div key={group.id} className="bg-white/95 dark:bg-[#050505] border border-slate-200/70 dark:border-[#1f1f1f] rounded-3xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer"
              onClick={() => onOpenOrderDetails(group)}
            >
              <div className="p-6 border-b border-slate-200/70 dark:border-[#1f1f1f] bg-gradient-to-r from-emerald-50/80 via-white/40 to-transparent dark:from-[#1f1f1f]/60">
                <div className="flex flex-wrap justify-between items-center gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <Package className="w-5 h-5 text-emerald-500" />
                      <p className="text-xs uppercase tracking-widest text-slate-600 dark:text-slate-300">Commande #{displayRef}</p>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {date.toLocaleDateString('fr-FR')}</span>
                      <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`px-4 py-2 rounded-full text-[9px] font-black uppercase ${
                      group.status === 'delivered' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30' : 'bg-orange-500/10 text-orange-500 border border-orange-500/30'
                    }`}>
                      {group.status === 'delivered' ? 'Livrée' : 'En cours'}
                    </span>
                    {client.show_price !== false && (
                      <p className="text-2xl font-black text-emerald-500">{formatCurrency(totalAmount)}</p>
                    )}
                    <Eye className="w-5 h-5 text-slate-400 hover:text-emerald-500 transition-colors" />
                  </div>
                </div>
              </div>
              
              <div className="p-6">
                <div className="flex flex-wrap gap-3">
                  {group.orders.slice(0, 3).map((order) => {
                    const product = products.find(p => String(p.id) === String(order.product_id))
                    return (
                      <div key={order.id} className="flex items-center gap-2 bg-slate-100 dark:bg-[#0A0A0A] px-3 py-2 rounded-full">
                        <span className="text-sm font-bold">{product?.name || 'Produit'}</span>
                        <span className="text-xs text-slate-400">x{order.quantity}</span>
                      </div>
                    )
                  })}
                  {group.orders.length > 3 && (
                    <div className="bg-slate-100 dark:bg-[#0A0A0A] px-3 py-2 rounded-full">
                      <span className="text-sm">+{group.orders.length - 3} autre(s)</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })
      )}

      {/* Modal Détails commande */}
      {showOrderDetails && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0A0A0A] rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border dark:border-[#1f1f1f]">
            <div className="p-6 border-b dark:border-[#1f1f1f] flex justify-between items-center sticky top-0 bg-white dark:bg-[#0A0A0A]">
              <h2 className="font-black text-xl">Détails de la commande</h2>
              <button onClick={onCloseOrderDetails} className="p-2 hover:bg-slate-100 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-xs text-slate-400 mb-1">Référence</p>
                  <p className="font-mono font-bold text-lg">{selectedOrder.groupId}</p>
                </div>
                <span className={`px-4 py-2 rounded-full text-xs font-black uppercase ${
                  selectedOrder.status === 'delivered' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-orange-500/10 text-orange-500'
                }`}>
                  {selectedOrder.status === 'delivered' ? 'Livrée' : 'En cours'}
                </span>
              </div>
              
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-slate-50 dark:bg-[#050505] p-4 rounded-2xl">
                  <p className="text-xs text-slate-400 mb-2">Fournisseur</p>
                  <p className="font-bold">{merchantSettings?.company_name || 'TradePro'}</p>
                  {merchantSettings?.company_phone && <p className="text-sm text-slate-400 mt-2">{merchantSettings.company_phone}</p>}
                </div>
                <div className="bg-slate-50 dark:bg-[#050505] p-4 rounded-2xl">
                      <p className="text-xs text-slate-400 mb-2">Medecin</p>
                  <p className="font-bold">{selectedOrder.clientInfo.name}</p>
                  {selectedOrder.clientInfo.email && <p className="text-sm text-slate-400 mt-2">{selectedOrder.clientInfo.email}</p>}
                </div>
              </div>
              
              <div className="space-y-4">
                {selectedOrder.orders.map((order) => {
                  const product = products.find(p => String(p.id) === String(order.product_id))
                  return (
                    <div key={order.id} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-[#050505] rounded-xl">
                      <div>
                        <p className="font-bold">{product?.name || 'Produit'}</p>
                        <p className="text-xs text-slate-400 mt-1">Quantité: {order.quantity}</p>
                      </div>
                      <p className="font-bold text-emerald-500">{formatCurrency((product?.price || 0) * order.quantity)}</p>
                    </div>
                  )
                })}
              </div>
              
              <div className="border-t dark:border-[#1f1f1f] pt-4">
                <div className="flex justify-between items-center">
                  <p className="text-xs text-slate-400">Total</p>
                  <p className="text-3xl font-black text-emerald-500">{formatCurrency(selectedOrder.totalAmount)}</p>
                </div>
              </div>
              
              <button onClick={() => onGeneratePDF(selectedOrder)} className="w-full bg-emerald-500 text-white py-3 rounded-xl font-black text-xs uppercase hover:bg-emerald-600 flex items-center justify-center gap-2">
                <Printer className="w-4 h-4" /> Télécharger PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
