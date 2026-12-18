import { useState } from 'react'
import PageHeader from '../components/ui/PageHeader'
import Tabs from '../components/ui/Tabs'
import DonationsTab from './Inventory/DonationsTab'
import InventoryTab from './Inventory/InventoryTab'

export default function Inventory() {
  const [tab, setTab] = useState('donations')
  return (
    <>
      <PageHeader title="Donations & Inventory" description="Record incoming donations and monitor stock levels." />
      <Tabs active={tab} onChange={setTab} tabs={[{ key: 'donations', label: 'Donations' }, { key: 'inventory', label: 'Inventory' }]} />
      {tab === 'donations' ? <DonationsTab /> : <InventoryTab />}
    </>
  )
}
