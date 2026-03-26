'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

export default function AdminZohoPage() {
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<{ connected: boolean; organization_id?: string; redirect_uri?: string; datacenter?: string; crm_enabled?: boolean } | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [configCheck, setConfigCheck] = useState<{ ready?: boolean; missing?: string[]; redirect_uri_used?: string } | null>(null)

  useEffect(() => {
    const err = searchParams.get('error')
    const ok = searchParams.get('connected')
    if (err) {
      if (err === 'no_org') {
        setMessage('Error: no_org – No organization found. Sign in to a Zoho account that has Zoho Books or Zoho Inventory set up. Create an organization in Zoho if needed, then try again.')
      } else {
        setMessage(`Error: ${err}`)
      }
    }
    if (ok) setMessage('Connected successfully.')
  }, [searchParams])

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/admin/zoho/status')
        if (res.ok) {
          const data = await res.json()
          setStatus(data)
        }
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleConnect = () => {
    window.location.href = '/api/admin/zoho/auth'
  }

  if (loading) return <p className="p-8 text-gray-600">Loading...</p>

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-gharbar-dark mb-6">Zoho Books, Inventory & CRM</h1>

      {message && (
        <div className={`mb-6 p-4 rounded ${message.startsWith('Error') ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>
          {message}
        </div>
      )}

      <div className="max-w-xl space-y-6">
        <div className="p-6 bg-white border border-gray-200 rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-4">Connection</h2>
          {status?.connected ? (
            <div>
              <p className="text-green-600 font-medium mb-2">
                ✓ Connected to Zoho Books &amp; Inventory{status?.crm_enabled !== false ? ' & CRM' : ''}
              </p>
              {status?.crm_enabled === false && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded text-sm text-amber-900">
                  CRM sync is off (ZOHO_CRM_ENABLED=false). Your server-based client has no CRM scope. Orders still sync to Zoho Books; only Deals in CRM are skipped.
                </div>
              )}
              <p className="text-sm text-gray-500 mb-4">Organization ID: {status.organization_id}</p>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleConnect}
                  className="px-4 py-2 border border-gharbar-primary text-gharbar-primary text-sm font-medium rounded-md hover:bg-gharbar-primary hover:text-white"
                >
                  Change Zoho account
                </button>
                <button
                  onClick={async () => {
                    if (!confirm('Disconnect Zoho? You can connect again anytime.')) return
                    const res = await fetch('/api/admin/zoho/disconnect', { method: 'POST' })
                    if (res.ok) {
                      setStatus({ connected: false })
                      setMessage('Disconnected. Connect again when ready.')
                    } else {
                      const d = await res.json()
                      setMessage('Error: ' + (d?.error || 'Disconnect failed'))
                    }
                  }}
                  className="px-4 py-2 border border-gray-300 text-gray-600 text-sm font-medium rounded-md hover:bg-gray-50"
                >
                  Disconnect
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-3">Use &quot;Change Zoho account&quot; to switch to another Zoho account, or &quot;Disconnect&quot; to remove the connection. If you added the CRM scope recently, disconnect and reconnect to get the new token.</p>
            </div>
          ) : (
            <div>
              <p className="text-gray-600 mb-4">Connect your Zoho account to sync orders to CRM (Deals), manage payments in Books (Invoices), and sync inventory.</p>
              <button
                onClick={handleConnect}
                className="px-4 py-2 bg-gharbar-primary text-white text-sm font-medium rounded-md hover:bg-gharbar-accent"
              >
                Connect Zoho
              </button>
            </div>
          )}
        </div>

        {status?.connected && (
          <div className="p-6 bg-white border border-gray-200 rounded-lg">
            <h2 className="font-semibold text-gharbar-dark mb-4">Sync</h2>
            <p className="text-sm text-gray-600 mb-4">
              Sync orders to Zoho CRM (Deals), Zoho Books (Sales Orders, Invoices, Payments), and Zoho Inventory from the{' '}
              <Link href="/admin/products" className="text-gharbar-primary hover:underline">
                Products
              </Link>{' '}
              and{' '}
              <Link href="/admin/orders" className="text-gharbar-primary hover:underline">
                Orders
              </Link>{' '}
              pages.
            </p>
            <ul className="text-sm text-gray-600 list-disc list-inside space-y-1">
              {status?.crm_enabled !== false ? (
                <li><strong>Sync to CRM</strong> – orders as Deals (manage leads and orders in CRM)</li>
              ) : (
                <li><strong>Sync to CRM</strong> – disabled (ZOHO_CRM_ENABLED=false; server-based client has no CRM scope)</li>
              )}
              <li><strong>Sync to Books</strong> – products as Items, orders as Sales Orders (invoicing and payments)</li>
              <li><strong>Sync to Inventory</strong> – products as Items with stock tracking, orders as Sales Orders (inventory management)</li>
              <li><strong>Sync from Inventory</strong> – pull Zoho Inventory items into website products (create new or update existing)</li>
            </ul>
          </div>
        )}

        <div className="p-6 bg-white border border-gray-200 rounded-lg">
          <h2 className="font-semibold text-gharbar-dark mb-4">Setup</h2>
          {status?.redirect_uri && (
            <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm font-medium text-amber-900 mb-2">Add this exact Redirect URI in Zoho API Console:</p>
              <code className="block text-sm bg-white p-2 rounded border border-amber-200 break-all select-all">{status.redirect_uri}</code>
              <p className="text-xs text-amber-800 mt-2">Copy and paste this into your Zoho client&apos;s Redirect URI field. It must match exactly.</p>
            </div>
          )}
          <ol className="text-sm text-gray-600 list-decimal list-inside space-y-2">
            <li>
              Create a Zoho API client at{' '}
              <a href={status?.datacenter === 'in' ? 'https://api-console.zoho.in' : 'https://api-console.zoho.com'} target="_blank" rel="noopener noreferrer" className="text-gharbar-primary hover:underline">
                api-console.zoho.{status?.datacenter === 'in' ? 'in' : 'com'}
              </a>
            </li>
            <li>Add the Redirect URI shown above (must match exactly)</li>
            <li>Add scopes: <code className="bg-gray-100 px-1 rounded">ZohoBooks.fullaccess.all,ZohoInventory.fullaccess.all</code> (required). Add <code className="bg-gray-100 px-1 rounded">ZohoCRM.modules.ALL</code> only if your client type allows CRM. If CRM scope isn&apos;t available (e.g. server-based client), add <code className="bg-gray-100 px-1 rounded">ZOHO_CRM_ENABLED=false</code> to .env.local and reconnect.</li>
            <li>
              Add to <code className="bg-gray-100 px-1 rounded">.env.local</code> (ZOHO_REDIRECT_URI must match the value above):
              <pre className="mt-2 p-3 bg-gray-100 rounded text-xs overflow-x-auto">
{`ZOHO_CLIENT_ID=your_client_id
ZOHO_CLIENT_SECRET=your_client_secret
ZOHO_REDIRECT_URI=http://localhost:3000/api/admin/zoho/callback
ZOHO_DATACENTER=in`}
              </pre>
            </li>
            <li><strong>Restart the Next.js dev server</strong> after changing .env.local</li>
          </ol>

          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm font-medium text-blue-900 mb-2">CRM sync: main client has no CRM scope?</p>
            <p className="text-sm text-blue-800 mb-2">
              Create a <strong>second</strong> Zoho client (e.g. Self Client or Server-based under Zoho CRM) at api-console.zoho.{status?.datacenter === 'in' ? 'in' : 'com'} with scope <code className="bg-white/70 px-1 rounded">ZohoCRM.modules.ALL</code>. Generate a refresh token (Self Client: grant token flow; Server-based: OAuth redirect once, then copy refresh token). Add to .env.local:
            </p>
            <pre className="text-xs bg-white p-2 rounded border border-blue-200 overflow-x-auto">
{`ZOHO_CRM_CLIENT_ID=your_crm_client_id
ZOHO_CRM_CLIENT_SECRET=your_crm_client_secret
ZOHO_CRM_REFRESH_TOKEN=your_crm_refresh_token`}
            </pre>
            <p className="text-xs text-blue-800 mt-2">Keep <code className="bg-white/70 px-1 rounded">ZOHO_CRM_ENABLED=true</code>. CRM API calls will use these credentials; Books and Inventory keep using the main connection above.</p>
            <p className="text-xs text-blue-800 mt-3 font-medium">Get the refresh token:</p>
            <ol className="text-xs text-blue-800 list-decimal list-inside mt-1 space-y-1">
              <li>In Zoho Self Client, click Generate Code (scope ZohoCRM.modules.ALL), copy the code.</li>
              <li>Paste it below and click Exchange. Copy the <strong>refresh_token</strong> from the result into .env.local as ZOHO_CRM_REFRESH_TOKEN (not the code).</li>
            </ol>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <input
                type="text"
                id="crm-code-input"
                placeholder="Paste generated code here"
                className="flex-1 min-w-[200px] px-3 py-2 border border-blue-300 rounded text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  const input = document.getElementById('crm-code-input') as HTMLInputElement
                  const code = input?.value?.trim()
                  if (!code) {
                    alert('Paste the code from Zoho Self Client first.')
                    return
                  }
                  try {
                    const res = await fetch('/api/admin/zoho/exchange-crm-code', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ code }),
                    })
                    const data = await res.json()
                    if (res.ok && data.refresh_token) {
                      prompt('Copy this refresh_token into .env.local as ZOHO_CRM_REFRESH_TOKEN:', data.refresh_token)
                    } else {
                      alert(data?.error || JSON.stringify(data?.details || data))
                    }
                  } catch (e) {
                    alert((e as Error).message)
                  }
                }}
                className="px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700"
              >
                Exchange code → get refresh_token
              </button>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-200">
            <p className="text-sm font-medium text-gray-700 mb-2">Connection not working?</p>
            <button
              onClick={async () => {
                const res = await fetch('/api/admin/zoho/config-check')
                const data = await res.json()
                setConfigCheck(data)
              }}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50"
            >
              Check config
            </button>
            {configCheck && (
              <div className={`mt-3 p-4 rounded text-sm ${configCheck.ready ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}>
                {configCheck.ready ? (
                  <p>Config looks good. If connection still fails, ensure the Redirect URI in Zoho API Console matches exactly.</p>
                ) : (
                  <div>
                    {configCheck.missing?.length ? (
                      <p>Missing in .env.local: {configCheck.missing.join(', ')}. Restart the dev server after adding them.</p>
                    ) : (
                      <p>Config loaded. Redirect URI used: <code className="break-all">{configCheck.redirect_uri_used}</code></p>
                    )}
                    <p className="mt-2">India = api-console.zoho.in, ZOHO_DATACENTER=in. US = api-console.zoho.com, ZOHO_DATACENTER=com</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
