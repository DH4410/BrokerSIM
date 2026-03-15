import { useState } from 'react'
import { useGameState, useGameDispatch } from '../../context/GameStateContext'
import { SHIPPING_METHODS } from '../../constants/shipping'
import { asCurrency } from '../../utils/format'
import { WarehouseStage } from './WarehouseStage'
import styles from './WarehouseApp.module.css'

export function WarehouseApp() {
  const state = useGameState()
  const dispatch = useGameDispatch()
  const [panelOpen, setPanelOpen] = useState(false)

  const {
    dealPhase,
    purchasedItem,
    agreedPrice,
    warehousePicked,
    readyForDispatch,
    handlingSeconds,
    shippingMethodId,
  } = state

  const handlePackagePicked = (seconds: number) => {
    dispatch({ type: 'WAREHOUSE_PICKED', seconds })
  }

  const handlePackageReady = (seconds: number) => {
    dispatch({ type: 'WAREHOUSE_READY', seconds })
  }

  const mainMessage =
    dealPhase === 'browsing' || dealPhase === 'negotiating'
      ? 'Complete negotiation first.'
      : dealPhase === 'completed'
        ? 'Package already dispatched.'
        : 'No package to handle.'

  return (
    <div className={styles.container}>
      {/* ─── Main Area ─── */}
      <div className={styles.mainArea}>
        {dealPhase === 'warehousing' && purchasedItem ? (
          <div className={styles.stageWrap}>
            <WarehouseStage
              itemCategory={purchasedItem.offer.category}
              itemModel={purchasedItem.offer.model}
              shippingMethodId={shippingMethodId}
              onPackagePicked={handlePackagePicked}
              onPackageReady={handlePackageReady}
              onReturnToLaptop={() => setPanelOpen(true)}
            />
          </div>
        ) : (
          <div className={styles.placeholder}>
            <span className={styles.placeholderIcon}>📦</span>
            <span className={styles.placeholderText}>{mainMessage}</span>
          </div>
        )}
      </div>

      <button
        type="button"
        className={`${styles.panelToggle} ${panelOpen ? styles.panelToggleOpen : ''}`}
        onClick={() => setPanelOpen((open) => !open)}
      >
        {panelOpen ? 'Hide Dispatch Panel' : 'Show Dispatch Panel'}
      </button>

      {/* ─── Sidebar ─── */}
      <aside className={`${styles.sidebar} ${panelOpen ? styles.sidebarOpen : ''}`}>
        {/* Item Info */}
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Item Info</h4>
          {purchasedItem ? (
            <div className={styles.infoGrid}>
              <span className={styles.infoLabel}>Category</span>
              <span>{purchasedItem.offer.category}</span>
              <span className={styles.infoLabel}>Model</span>
              <span>{purchasedItem.offer.model}</span>
              <span className={styles.infoLabel}>Agreed Price</span>
              <span className={styles.infoValue}>{asCurrency(agreedPrice)}</span>
            </div>
          ) : (
            <p className={styles.emptyHint}>No item purchased yet.</p>
          )}
        </div>

        {/* Shipping Methods */}
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Shipping Method</h4>
          <div className={styles.shippingList}>
            {SHIPPING_METHODS.map((method) => (
              <label
                key={method.id}
                className={`${styles.shippingOption} ${method.id === shippingMethodId ? styles.shippingSelected : ''}`}
              >
                <input
                  type="radio"
                  name="shippingMethod"
                  value={method.id}
                  checked={method.id === shippingMethodId}
                  onChange={() => dispatch({ type: 'SET_SHIPPING_METHOD', methodId: method.id })}
                  className={styles.radioInput}
                />
                <div className={styles.shippingInfo}>
                  <span className={styles.shippingName}>{method.name}</span>
                  <span className={styles.shippingDetail}>
                    {method.transitDays}d transit &middot; {asCurrency(method.cost)} &middot;{' '}
                    {Math.round(method.damageRisk * 100)}% dmg risk
                  </span>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Checklist */}
        <div className={styles.section}>
          <h4 className={styles.sectionTitle}>Dispatch Checklist</h4>
          <div className={styles.checklist}>
            <div className={styles.checkItem}>
              <span className={warehousePicked ? styles.checkDone : styles.checkPending}>
                {warehousePicked ? '\u2713' : '\u25CB'}
              </span>
              <span>Package picked</span>
            </div>
            <div className={styles.checkItem}>
              <span className={readyForDispatch ? styles.checkDone : styles.checkPending}>
                {readyForDispatch ? '\u2713' : '\u25CB'}
              </span>
              <span>On dispatch pad</span>
            </div>
            <div className={styles.checkItem}>
              <span className={styles.checkPending}>\u23F1</span>
              <span>Handling time: {handlingSeconds.toFixed(1)}s</span>
            </div>
          </div>
        </div>

        {/* Dispatch Button */}
        <div className={styles.dispatchSection}>
          <button
            className={styles.dispatchBtn}
            disabled={!readyForDispatch || dealPhase !== 'warehousing'}
            onClick={() => dispatch({ type: 'COMPLETE_DISPATCH' })}
          >
            Dispatch to Customer
          </button>
        </div>
      </aside>
    </div>
  )
}
