import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { getSessionSafe, cleanupCorruptedSupabaseSession } from '../utils/supabase-session'

export function SupabaseDebug() {
    const [status, setStatus] = useState('INIT')
    const [logs, setLogs] = useState<string[]>([])
    const [data, setData] = useState<any>(null)

    const addLog = (msg: string) => setLogs(prev => [...prev, `${new Date().toISOString().slice(11, 19)} ${msg}`])

    const runTest = async () => {
        setStatus('RUNNING')
        setLogs([])
        addLog('Starting connection test...')

        try {
            // 1. Check URL/Key
            const url = (import.meta as any).env.VITE_SUPABASE_URL
            const key = (import.meta as any).env.VITE_SUPABASE_ANON_KEY?.slice(0, 10) + '...'
            addLog(`URL: ${url}`)
            addLog(`Key: ${key}`)

            // 1b. RAW FETCH TEST (To rule out SDK issues)
            addLog('pinging Supabase URL (raw fetch)...')
            try {
                const controller = new AbortController()
                const timeoutId = setTimeout(() => controller.abort(), 5000)
                const res = await fetch(`${url}/rest/v1/?apikey=${(import.meta as any).env.VITE_SUPABASE_ANON_KEY}`, {
                    signal: controller.signal
                })
                clearTimeout(timeoutId)
                if (res.ok) {
                    addLog('✅ Raw Fetch SUCCESS (Network is OK)')
                } else {
                    addLog(`❌ Raw Fetch Failed: ${res.status} ${res.statusText}`)
                }
            } catch (e: any) {
                addLog(`❌ RAW NETWORK ERROR: ${e.message}`)
                addLog('👉 FIREWALL OR ANTIVIRUS BLOCKING CONNECTION?')
                setStatus('ERROR')
                return
            }

            // 2. Simple Health Check (auth session) with FORCE TIMEOUT
            addLog('Checking Auth Session (with 5s timeout)...')

            const { session, error: sessionError } = await getSessionSafe(5000)

            if (sessionError) {
                if (sessionError.message?.includes('TIMEOUT')) {
                    addLog('🚨 AUTH TIMEOUT: Supabase SDK is hanging.')
                    addLog('🧹 Nettoyage automatique de la session corrompue...')
                    cleanupCorruptedSupabaseSession()
                    addLog('✅ Session nettoyée. Rechargez la page.')
                } else {
                    addLog(`❌ Auth Error: ${sessionError.message}`)
                }
            } else if (session) {
                addLog(`✅ Auth Connected. User: ${session.user?.email || 'None'}`)
            } else {
                addLog('ℹ️ No active session')
            }

            // 3. Simple Table Check (incidents - usually safer)
            addLog('Fetching 1 incident (health check)...')
            const { data: incData, error: incError } = await supabase
                .from('incidents')
                .select('id')
                .limit(1)

            if (incError) {
                addLog(`❌ Incident Table Error: ${incError.message}`)
            } else {
                addLog(`✅ Confirmed access to 'incidents' table`)
            }

            // 4. Critical Table Check (users)
            addLog('Fetching users table (CHECKING FOR TIMEOUT)...')

            const controller = new AbortController()
            const timeoutId = setTimeout(() => controller.abort(), 8000)

            const { data: userData, error: userError } = await supabase
                .from('users')
                .select('id, full_name', { count: 'exact' })
                .limit(5)
                .abortSignal(controller.signal)

            clearTimeout(timeoutId)

            if (userError) {
                setStatus('ERROR')
                addLog(`❌ USERS TABLE ERROR: ${userError.message}`)
                return
            }

            setStatus('SUCCESS')
            addLog(`✅ Success! Users loaded: ${userData?.length || 0} rows`)
            setData(userData)

        } catch (err: any) {
            setStatus('CRASH')
            addLog(`❌ Exception: ${err.message}`)
            if (err.name === 'AbortError') {
                addLog('🚨 TIMEOUT DETECTED on users table!')
                addLog('The Infinite Loop / RLS recursion is likely still active.')
            }
        }
    }

    const [isMinimized, setIsMinimized] = useState(true)

    if (isMinimized) {
        return (
            <div className="fixed bottom-4 left-4 z-50">
                <button
                    onClick={() => setIsMinimized(false)}
                    className="bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 font-bold"
                    title="Ouvrir le Debugger"
                >
                    🐞 Debug
                </button>
            </div>
        )
    }

    return (
        <div className="p-4 m-4 border-4 border-red-500 bg-white z-50 fixed bottom-0 left-0 w-96 shadow-2xl h-[500px] overflow-auto">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold">Supabase Debugger</h2>
                <button
                    onClick={() => setIsMinimized(true)}
                    className="text-gray-500 hover:text-gray-700 font-bold px-2"
                >
                    _ Réduire
                </button>
            </div>

            <button
                onClick={runTest}
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 w-full mb-4"
            >
                Lancer le Test Connexion
            </button>

            <button
                onClick={() => {
                    cleanupCorruptedSupabaseSession()
                    alert(`Nettoyage terminé ! Toutes les clés Supabase corrompues ont été supprimées. La page va se recharger.`)
                    window.location.reload()
                }}
                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 w-full mb-4 font-bold"
            >
                ⚠️ RÉINITIALISER LA SESSION (Corriger le bug)
            </button>

            <div className={`p-2 mb-2 font-bold text-center rounded ${status === 'SUCCESS' ? 'bg-green-100 text-green-800' :
                status === 'ERROR' || status === 'CRASH' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100'
                }`}>
                Status: {status}
            </div>

            <div className="bg-gray-900 text-green-400 p-2 font-mono text-xs mb-2 h-40 overflow-auto">
                {logs.map((log, i) => <div key={i}>{log}</div>)}
            </div>

            {data && (
                <pre className="bg-gray-100 p-2 text-xs overflow-auto">
                    {JSON.stringify(data, null, 2)}
                </pre>
            )}
        </div>
    )
}
