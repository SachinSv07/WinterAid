
import { useState, useRef, useEffect, type FormEvent } from 'react'
import {
  Bot,
  Send,
  User,
  Sparkles,
  Trash2,
  Loader2,
  AlertCircle,
  Package,
  Building2,
  ClipboardList,
  Users,
  Check,
  X,
  ShieldCheck,
} from 'lucide-react'

interface Message {
  id: number
  role: 'user' | 'assistant'
  content: string
}

interface SavedChat {
  sessionId: string
  messages: Message[]
}

const API_URL =
  import.meta.env.VITE_AGENT_API_URL || 'http://127.0.0.1:8000'

const STORAGE_KEY = 'winteraid-ai-chat'

const createSessionId = () =>
  `winteraid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

const suggestions = [
  {
    label: 'Overall assessment',
    description: 'Assess the complete WinterAid situation.',
    icon: Sparkles,
    prompt:
      'Assess the overall WinterAid situation using shelters, requests, inventory, volunteers and deliveries.',
  },
  {
    label: 'Inventory status',
    description: 'Check low-stock items and thresholds.',
    icon: Package,
    prompt:
      'Check all inventory items against their low-stock thresholds. Show item, available quantity and threshold.',
  },
  {
    label: 'Allocation recommendations',
    description: 'Find requests that need resources.',
    icon: ClipboardList,
    prompt:
      'Generate allocation recommendations for all eligible outstanding requests. This is read-only. Do not approve allocations.',
  },
  {
    label: 'Volunteer recommendations',
    description: 'Find volunteers for pending deliveries.',
    icon: Users,
    prompt:
      'Recommend volunteers for every delivery currently awaiting assignment. Do not assign anyone.',
  },
  {
    label: 'Shelter situation',
    description: 'Review shelter status and priorities.',
    icon: Building2,
    prompt:
      'Give me an overview of all shelters, their status and priorities.',
  },
]

function loadSavedChat(): SavedChat {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)

    if (saved) {
      const parsed = JSON.parse(saved)

      if (
        typeof parsed.sessionId === 'string' &&
        Array.isArray(parsed.messages)
      ) {
        return parsed
      }
    }
  } catch (error) {
    console.error('Could not restore saved chat:', error)
  }

  return {
    sessionId: createSessionId(),
    messages: [],
  }
}

function hasPendingApproval(content: string) {
  return (
    /reply\s+CONFIRM/i.test(content) ||
    /awaiting confirmation/i.test(content) ||
    /no data has been changed/i.test(content)
  )
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g)

  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }

    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={index}
          className="rounded bg-gray-100 px-1 py-0.5 text-xs"
        >
          {part.slice(1, -1)}
        </code>
      )
    }

    return <span key={index}>{part}</span>
  })
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.split('\n')
  const elements: React.ReactNode[] = []

  let tableRows: string[][] = []
  let tableKey = 0

  const flushTable = () => {
    if (tableRows.length === 0) return

    const rows = tableRows.filter(
      (row) => !row.every((cell) => /^:?-{3,}:?$/.test(cell.trim()))
    )

    if (rows.length > 0) {
      elements.push(
        <div
          key={`table-${tableKey++}`}
          className="my-3 overflow-x-auto rounded-lg border border-gray-200"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-gray-50">
              <tr>
                {rows[0].map((cell, index) => (
                  <th
                    key={index}
                    className="whitespace-nowrap border-b border-gray-200 px-3 py-2 font-semibold text-gray-700"
                  >
                    {renderInline(cell.trim())}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="border-b border-gray-100 last:border-0"
                >
                  {rows[0].map((_, colIndex) => (
                    <td
                      key={colIndex}
                      className="px-3 py-2 text-gray-600"
                    >
                      {renderInline(row[colIndex]?.trim() ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }

    tableRows = []
  }

  lines.forEach((line, index) => {
    const trimmed = line.trim()

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      tableRows.push(trimmed.slice(1, -1).split('|'))
      return
    }

    flushTable()

    if (!trimmed) {
      elements.push(<div key={index} className="h-2" />)
    } else if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={index} className="mt-3 font-semibold text-gray-900">
          {renderInline(trimmed.slice(4))}
        </h4>
      )
    } else if (trimmed.startsWith('## ')) {
      elements.push(
        <h3 key={index} className="mt-3 text-base font-semibold text-gray-900">
          {renderInline(trimmed.slice(3))}
        </h3>
      )
    } else if (trimmed.startsWith('# ')) {
      elements.push(
        <h3 key={index} className="mt-3 text-lg font-semibold text-gray-900">
          {renderInline(trimmed.slice(2))}
        </h3>
      )
    } else if (/^[-*]\s/.test(trimmed)) {
      elements.push(
        <div key={index} className="flex gap-2 pl-2">
          <span className="text-gray-400">•</span>
          <span>{renderInline(trimmed.slice(2))}</span>
        </div>
      )
    } else if (/^\d+\.\s/.test(trimmed)) {
      elements.push(
        <div key={index} className="pl-2">
          {renderInline(trimmed)}
        </div>
      )
    } else {
      elements.push(<p key={index}>{renderInline(trimmed)}</p>)
    }
  })

  flushTable()

  return (
    <div className="space-y-1 break-words text-sm leading-6 text-gray-700">
      {elements}
    </div>
  )
}

export default function Assistant() {
  const [initialChat] = useState<SavedChat>(() => loadSavedChat())

  const [sessionId, setSessionId] = useState(initialChat.sessionId)
  const [messages, setMessages] = useState<Message[]>(initialChat.messages)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [approvalPending, setApprovalPending] = useState(() => {
    const lastAssistantMessage = [...initialChat.messages]
      .reverse()
      .find((message) => message.role === 'assistant')

    return lastAssistantMessage
      ? hasPendingApproval(lastAssistantMessage.content)
      : false
  })

  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Save messages and session ID whenever they change.
  useEffect(() => {
    try {
      const savedChat: SavedChat = {
        sessionId,
        messages,
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChat))
    } catch (error) {
      console.error('Could not save chat:', error)
      setError('Unable to save chat history in this browser.')
    }
  }, [messages, sessionId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const sendMessage = async (
    text?: string,
    showUserMessage = true
  ) => {
    const messageText = (text ?? input).trim()

    if (!messageText || loading) return

    if (showUserMessage) {
      const userMessage: Message = {
        id: Date.now(),
        role: 'user',
        content: messageText,
      }

      setMessages((previous) => [...previous, userMessage])
    }

    setInput('')
    setError('')
    setLoading(true)

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: messageText,
          session_id: sessionId,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'The AI assistant could not process your request.'
        )
      }

      if (!data.success || !data.response) {
        throw new Error('The AI assistant returned an empty response.')
      }

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: data.response,
        },
      ])

      setApprovalPending(hasPendingApproval(data.response))
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to connect to the AI assistant.'

      setError(message)
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void sendMessage()
  }

  const clearChat = () => {
    if (loading) return

    const newSessionId = createSessionId()

    setMessages([])
    setSessionId(newSessionId)
    setError('')
    setInput('')
    setApprovalPending(false)

    localStorage.removeItem(STORAGE_KEY)
  }

  return (
    <div className="flex h-[calc(100vh-7.5rem)] min-h-[550px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-900 text-white">
            <Bot className="h-5 w-5" />
          </div>

          <div>
            <h1 className="font-semibold text-gray-900">
              WinterAid AI Assistant
            </h1>
            <p className="text-xs text-gray-500">
              Relief operations intelligence
            </p>
          </div>
        </div>

        <button
          onClick={clearChat}
          disabled={loading || messages.length === 0}
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-gray-500 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
          Clear chat
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-900 text-white">
                <Sparkles className="h-7 w-7" />
              </div>

              <h2 className="text-xl font-semibold text-gray-900">
                How can I help WinterAid?
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Ask questions, analyse operations, and get recommendations
                based on live WinterAid data.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {suggestions.map((suggestion) => {
                const Icon = suggestion.icon

                return (
                  <button
                    key={suggestion.label}
                    onClick={() => void sendMessage(suggestion.prompt)}
                    disabled={loading}
                    className="rounded-xl border border-gray-200 p-4 text-left transition hover:border-gray-400 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <Icon className="h-4 w-4 text-gray-700" />
                      <span className="text-sm font-semibold text-gray-800">
                        {suggestion.label}
                      </span>
                    </div>

                    <p className="text-xs leading-5 text-gray-500">
                      {suggestion.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {message.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`min-w-0 max-w-[90%] rounded-2xl px-4 py-3 sm:max-w-[85%] ${
                    message.role === 'user'
                      ? 'bg-gray-900 text-white'
                      : 'bg-gray-50'
                  }`}
                >
                  {message.role === 'user' ? (
                    <p className="whitespace-pre-wrap break-words text-sm leading-6">
                      {message.content}
                    </p>
                  ) : (
                    <FormattedMessage content={message.content} />
                  )}
                </div>

                {message.role === 'user' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-200 text-gray-600">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-900 text-white">
                  <Bot className="h-4 w-4" />
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing WinterAid request...
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}

        {error && (
          <div className="mx-auto mt-4 flex max-w-3xl items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Input and Approval */}
      <div className="border-t border-gray-100 bg-white px-4 py-4 sm:px-6">

        {/* Approval Panel */}
        {approvalPending && (
          <div className="mx-auto mb-3 max-w-3xl overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

            <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50">
                <ShieldCheck className="h-5 w-5 text-amber-600" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900">
                  Approval required
                </p>
                <p className="text-xs text-gray-500">
                  Review the proposed action before proceeding.
                </p>
              </div>

              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                Pending
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 p-3">
              <button
                type="button"
                onClick={() => void sendMessage('CANCEL', false)}
                disabled={loading}
                className="flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" />
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void sendMessage('CONFIRM', false)}
                disabled={loading}
                className="flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                Confirm
              </button>
            </div>
          </div>
        )}

        {/* Chat Input */}
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-3xl items-end gap-3 rounded-xl border border-gray-200 bg-gray-50 p-2 focus-within:border-gray-400"
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                void sendMessage()
              }
            }}
            placeholder="Ask WinterAid anything..."
            rows={1}
            disabled={loading}
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Send message"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </form>

        <p className="mt-2 text-center text-[11px] text-gray-400">
          AI-generated recommendations are read-only. Verify decisions before
          taking operational action.
        </p>
      </div>
    </div>
  )
}
