import { useMemo } from 'react'
import { useGameState, useGameDispatch } from '../../context/GameStateContext'
import { SHIPPING_METHODS } from '../../constants/shipping'
import { supplierTrustHint } from '../../utils/supplier'
import { asCurrency } from '../../utils/format'
import { SUPPLIERS } from '../../constants/suppliers'
import type { Offer, OfferSortKey } from '../../types/game'
import styles from './SupplyNet.module.css'

const SORT_PILLS: { key: OfferSortKey; label: string }[] = [
  { key: 'landed', label: 'Landed Cost' },
  { key: 'listPrice', label: 'List Price' },
  { key: 'condition', label: 'Condition' },
  { key: 'risk', label: 'Risk' },
  { key: 'trust', label: 'Trust' },
]

function sortValue(offer: Offer, key: OfferSortKey): number {
  switch (key) {
    case 'landed':
      return offer.listPrice + offer.inboundShipping
    case 'listPrice':
      return offer.listPrice
    case 'condition':
      return offer.conditionScore
    case 'risk':
      return offer.inboundRisk
    case 'trust':
      return offer.supplierTrust
  }
}

export function SupplyNet() {
  const state = useGameState()
  const dispatch = useGameDispatch()

  const {
    scenario,
    selectedOfferId,
    offerSortKey,
    offerSortDirection,
    purchasedItem,
    dealPhase,
    quotePrice,
    shippingMethodId,
    supplierTrust,
  } = state

  const shipping = SHIPPING_METHODS.find((m) => m.id === shippingMethodId) ?? SHIPPING_METHODS[0]

  const sortedOffers = useMemo(() => {
    const sorted = [...scenario.offers].sort((a, b) => {
      const va = sortValue(a, offerSortKey)
      const vb = sortValue(b, offerSortKey)
      return offerSortDirection === 'asc' ? va - vb : vb - va
    })
    return sorted
  }, [scenario.offers, offerSortKey, offerSortDirection])

  const selectedOffer = scenario.offers.find((o) => o.id === selectedOfferId)
  const landedCost = selectedOffer ? selectedOffer.listPrice + selectedOffer.inboundShipping : 0
  const estimatedProfit = quotePrice - landedCost - shipping.cost

  const canBuy = dealPhase === 'browsing' && !purchasedItem

  return (
    <div className={styles.container}>
      {/* Toolbar */}
      <div className={styles.toolbar}>
        <span className={styles.toolbarLabel}>Sort by:</span>
        {SORT_PILLS.map((pill) => (
          <button
            key={pill.key}
            className={`${styles.sortPill} ${offerSortKey === pill.key ? styles.sortPillActive : ''}`}
            onClick={() => dispatch({ type: 'SET_OFFER_SORT', key: pill.key })}
          >
            {pill.label}
            {offerSortKey === pill.key && (
              <span className={styles.sortArrow}>
                {offerSortDirection === 'asc' ? ' \u25B2' : ' \u25BC'}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Offer List */}
      <div className={styles.offerList}>
        {sortedOffers.map((offer) => {
          const landed = offer.listPrice + offer.inboundShipping
          const isSelected = offer.id === selectedOfferId
          const condColor =
            offer.conditionScore >= 85
              ? '#2e8b57'
              : offer.conditionScore >= 70
                ? '#c5a832'
                : '#c0392b'
          const riskPct = Math.round(offer.inboundRisk * 100)
          const riskColor = riskPct <= 8 ? '#2e8b57' : riskPct <= 15 ? '#c5a832' : '#c0392b'
          const trustHint = supplierTrustHint(offer.supplierTrust)

          return (
            <button
              key={offer.id}
              className={`${styles.offerCard} ${isSelected ? styles.offerSelected : ''}`}
              onClick={() => dispatch({ type: 'SELECT_OFFER', offerId: offer.id })}
            >
              <div className={styles.offerHeader}>
                <span className={styles.supplierBadge}>{offer.supplier}</span>
                <span className={styles.categoryTag}>{offer.category}</span>
              </div>
              <div className={styles.offerModel}>{offer.model}</div>
              <div className={styles.offerStats}>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>List</span>
                  <span className={styles.statValue}>{asCurrency(offer.listPrice)}</span>
                </div>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>Inbound</span>
                  <span className={styles.statValue}>{asCurrency(offer.inboundShipping)}</span>
                </div>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>Landed</span>
                  <span className={`${styles.statValue} ${styles.statBold}`}>
                    {asCurrency(landed)}
                  </span>
                </div>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>Condition</span>
                  <span className={styles.statValue} style={{ color: condColor, fontWeight: 700 }}>
                    {offer.conditionScore}
                  </span>
                </div>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>Risk</span>
                  <span className={styles.statValue} style={{ color: riskColor, fontWeight: 700 }}>
                    {riskPct}%
                  </span>
                </div>
                <div className={styles.statCol}>
                  <span className={styles.statLabel}>Trust</span>
                  <span className={styles.statValue}>
                    {offer.supplierTrust}{' '}
                    <span className={styles.trustHint}>{trustHint}</span>
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Supplier Trust Grid */}
      <div className={styles.trustGrid}>
        <h4 className={styles.trustGridTitle}>Supplier Trust</h4>
        <div className={styles.trustCards}>
          {SUPPLIERS.map((name) => (
            <div key={name} className={styles.trustCard}>
              <span className={styles.trustName}>{name}</span>
              <span className={styles.trustScore}>{supplierTrust[name] ?? '?'}</span>
              <span className={styles.trustHintSmall}>
                {supplierTrustHint(supplierTrust[name] ?? 50)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className={styles.actionBar}>
        <div className={styles.costBreakdown}>
          <span>
            Landed: <strong>{asCurrency(landedCost)}</strong>
          </span>
          <span>
            Quote: <strong>{asCurrency(quotePrice)}</strong>
          </span>
          <span style={{ color: estimatedProfit >= 0 ? '#2e8b57' : '#c0392b' }}>
            Est. Profit: <strong>{asCurrency(Math.round(estimatedProfit))}</strong>
          </span>
        </div>
        <div className={styles.buySection}>
          {purchasedItem ? (
            <span className={styles.acquiredMsg}>Item acquired. Negotiate in Brostangram.</span>
          ) : (
            <button
              className={styles.buyBtn}
              disabled={!canBuy}
              onClick={() => dispatch({ type: 'BUY_OFFER' })}
            >
              Purchase Item
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
