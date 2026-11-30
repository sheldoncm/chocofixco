import { useState, useEffect, useRef } from 'react'
import { Link } from 'wouter'
import axios from 'axios'
import { useSetAtom, useAtomValue } from 'jotai'
import { confirmationAtom } from '../state/orders'
import { orderDraftAtom } from '../state/orderDraft'
import { userAtom } from '../state/auth'
import {
  isOrderInstruction,
  handleOrderInstruction
} from '../utils/conciergeOrders'
import './ChocolateConcierge.css'

// State controls visibility, dimensions and conversation history.
// Refs support pointer interactions and automatic scrolling.

const welcome = {
  role: 'assistant',
  text: 'Welcome to ChocoFixCo. I can help you discover our chocolates, choose a gift or plan your order.'
}

const suggestions = [
  'Help me choose a gift',
  'Chocolates under $30',
  'How early should I order?',
  'Show my orders'
]

export default function ChocolateConcierge() {
  const setOrderDraft = useSetAtom(orderDraftAtom)
  const confirmation = useAtomValue(confirmationAtom)
  const assistedOrder = useRef(null)
  const acknowledgedOrder = useRef(null)
  const [completedEstimates, setCompletedEstimates] = useState([])

  function prepareCheckout(item, estimateKey) {
    assistedOrder.current = {
      estimateKey,
      previousOrderId: confirmation?.order_id
    }
    setOrderDraft({
      product_id: Number(item.product_id),
      quantity: item.quantity || 1,
      fulfilment_method: item.delivery_fee > 0
        ? 'Delivery' : 'Collection'
    })
    setOpen(false)
  }

  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState([welcome])
  const [loading, setLoading] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const [size, setSize] = useState({ width: 400, height: 580 })
  const [position, setPosition] = useState(null)

  const panel = useRef(null)
  const history = useRef(null)
  const interaction = useRef(null)
  const pending = useRef(false)
  const context = useRef({})
  const activeRequest = useRef(null)
  const user = useAtomValue(userAtom)
  const transaction = useRef(null)
  const [transactionBusy, setTransactionBusy] = useState(false)
  const previousUser = useRef(user)

  // Do not expose one customer's conversation to another.
  useEffect(() => {
    if (previousUser.current && previousUser.current !== user) {
      clearChat()
    }
    previousUser.current = user
  }, [user])


  // The acknowledgement uses the server-confirmed order,
  // not an AI-generated estimate.
  useEffect(() => {
    const assisted = assistedOrder.current

    if (!assisted || !confirmation?.order_id ||
        confirmation.order_id === assisted.previousOrderId ||
        confirmation.order_id === acknowledgedOrder.current) return

    acknowledgedOrder.current = confirmation.order_id
    assistedOrder.current = null

    setCompletedEstimates(previous => [
      ...previous, assisted.estimateKey
    ])

    cancelResponse()
    context.current = {}

    setMessages(previous => [
      ...previous,
      {
        role: 'assistant',
        text: 'Thank you for choosing ChocoFixCo! Your order has been successfully placed.',
        order: confirmation
      }
    ])

    setOpen(true)
  }, [confirmation])

  function cancelResponse() {
    const controller = activeRequest.current
    activeRequest.current = null
    controller?.abort()
    pending.current = false
    setLoading(false)
  }

  function clearChat() {
    if (transactionBusy) return
    transaction.current = null
    setConfirmClear(false)
    cancelResponse()
    context.current = {}
    setMessages([welcome])
    setCompletedEstimates([])
    assistedOrder.current = null
    setQuery('')
  }


  useEffect(() => {
    if (history.current) {
      history.current.scrollTop = history.current.scrollHeight
    }
  }, [messages, loading, open])

  function clampPosition(left, top, width, height) {
    return {
      left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(top, window.innerHeight - height - 8))
    }
  }

  useEffect(() => {
    function fitWindow() {
      setSize(previous => ({
        width: Math.min(previous.width, window.innerWidth - 16),
        height: Math.min(previous.height, window.innerHeight - 16)
      }))
      setPosition(null)
    }

    window.addEventListener('resize', fitWindow)
    return () => window.removeEventListener('resize', fitWindow)
  }, [])

  function startInteraction(event, mode) {
    if (expanded || window.innerWidth <= 600) return
    if (event.target.closest('button')) return

    const rect = panel.current.getBoundingClientRect()

    interaction.current = {
      mode,
      x: event.clientX,
      y: event.clientY,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height
    }

    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  function moveInteraction(event) {
    const active = interaction.current
    if (!active) return

    const dx = event.clientX - active.x
    const dy = event.clientY - active.y

    if (active.mode === 'drag') {
      setPosition(clampPosition(
        active.left + dx,
        active.top + dy,
        active.width,
        active.height
      ))
    } else {
      const width = Math.max(320, Math.min(
        active.width + dx,
        window.innerWidth - active.left - 8
      ))

      const height = Math.max(360, Math.min(
        active.height + dy,
        window.innerHeight - active.top - 8
      ))

      setSize({ width, height })
      setPosition({ left: active.left, top: active.top })
    }
  }

  useEffect(() => {
    const header = panel.current?.querySelector('.cc-header')
    if (!header || expanded) return

    function resizeWithWheel(event) {
      if (window.innerWidth <= 600 || event.ctrlKey || event.metaKey) return
      event.preventDefault()

      const delta = event.deltaY < 0 ? 30 : -30
      setPosition(null)
      setSize(previous => ({
        width: Math.max(340, Math.min(
          previous.width + delta,
          window.innerWidth - 52, 760
        )),
        height: Math.max(380, Math.min(
          previous.height + delta,
          window.innerHeight - 52, 820
        ))
      }))
    }

    header.addEventListener('wheel', resizeWithWheel, { passive: false })
    return () => header.removeEventListener('wheel', resizeWithWheel)
  }, [open, expanded])

  function stopInteraction() {
    interaction.current = null
  }

  async function ask(question) {
    const text = question.trim()

    if (pending.current || text.length < 3) return

    const controller = new AbortController()
    activeRequest.current = controller
    const previousConversation = messages
      .filter(message => message !== welcome && !message.error)
      .slice(-6)
      .map(message => ({
        role: message.role,
        text: message.text
      }))

    pending.current = true
    setQuery('')
    setLoading(true)
    setMessages(previous => [
      ...previous,
      { role: 'user', text }
    ])

    try {
      if (transaction.current || isOrderInstruction(text) ||
          (context.current.order_id &&
           /\b(quantity|add|increase|decrease|need|want|instead)\b/i.test(text))) {
        setTransactionBusy(true)

        const outcome = await handleOrderInstruction({
          text,
          user,
          context: context.current,
          draft: transaction.current
        })

        setTransactionBusy(false)

        if (activeRequest.current !== controller) return

        if (outcome) {
          transaction.current = outcome.draft

          if (outcome.orderLink) {
            context.current.order_id = outcome.orderLink
          }

          if (outcome.order) {
            context.current = {
              order_id: outcome.order.order_id
            }
            assistedOrder.current = null
            setCompletedEstimates(previous => [
              ...previous,
              ...messages.flatMap((message, index) =>
                (message.calculations || []).map(
                  (_, i) => `${index}-calc-${i}`
                )
              )
            ])
          }

          setMessages(previous => [
            ...previous,
            {
              role: 'assistant',
              text: outcome.answer,
              order: outcome.order,
              orderLink: outcome.orderLink,
              showOrders: outcome.showOrders,
              orders: outcome.orders,
              signIn: outcome.signIn,
              profile: outcome.profile,
              confirm: outcome.confirm
            }
          ])

          return
        }
      }

      const { data } = await axios.post(
        '/api/ai/concierge',
        {
          query: text,
          context: context.current,
          history: previousConversation
        },
        {
          timeout: 240000,
          signal: controller.signal
        }
      )

      if (activeRequest.current !== controller) return

      const calculation = data.calculations?.find(
        item => item.available
      )

      if (calculation) {
        context.current = {
          product_id: Number(calculation.product_id),
          quantity: calculation.quantity,
          delivery: calculation.delivery_fee > 0
        }
      } else if (data.products?.length === 1) {
        const productId = Number(data.products[0].product_id)

        if (context.current.product_id !== productId) {
          context.current = { product_id: productId }
        }
      }

      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',
          text: data.answer,
          products: data.products,
          calculations: data.calculations,
          sources: data.sources
        }
      ])
    } catch (error) {
      if (activeRequest.current !== controller ||
          axios.isCancel(error)) return

      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',
          text: error.response?.data?.error ||
            'I am temporarily unavailable. Please try again shortly.',
          error: true
        }
      ])
    } finally {
      setTransactionBusy(false)
      if (activeRequest.current === controller) {
        activeRequest.current = null
        pending.current = false
        setLoading(false)
      }
    }
  }

  function formatText(text) {
    return String(text || '').split(/(\*\*[^*]+\*\*)/g)
      .map((part, index) =>
        part.startsWith('**') && part.endsWith('**')
          ? <strong key={index}>{part.slice(2, -2)}</strong>
          : part
      )
  }

  const panelStyle = expanded ? {} : {
    width: size.width,
    height: size.height,
    ...(position ? {
      left: position.left,
      top: position.top,
      right: 'auto',
      bottom: 'auto'
    } : {})
  }

  return (
    <div className="cc-widget">
      {!open && (
        <button className="cc-launcher"
          type="button"
          onClick={() => setOpen(true)}>
          <svg width="22" height="22" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="1.6"
            aria-hidden="true">
            <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l2-5a8.5 8.5 0 1 1 15-3.5Z"/>
            <path d="M9 11h7M9 14h4"/>
          </svg>
          <span>Chocolate Concierge</span>
        </button>
      )}

      {open && (
        <section ref={panel}
          className={`cc-panel ${expanded ? 'cc-expanded' : ''}`}
          style={panelStyle}
          aria-label="Chocolate Concierge">

          <div className="cc-header"
            title="Drag to move · Scroll to resize"
            onPointerDown={event => startInteraction(event, 'drag')}
            onPointerMove={moveInteraction}
            onPointerUp={stopInteraction}
            onPointerCancel={stopInteraction}>

            <img src="/images/chocofixco-products/02_logo-round.png"
              alt="" className="cc-avatar"/>

            <div className="cc-heading">
              <strong>Chocolate Concierge</strong>
              <small>Your personal chocolate guide</small>
            </div>

            <div className="cc-controls">


              <button type="button" title="Minimise"
                aria-label="Minimise chat"
                onClick={() => setOpen(false)}>−</button>
              <button type="button" title="Expand or restore"
                aria-label="Expand or restore chat"
                onClick={() => setExpanded(!expanded)}>
                {expanded ? '❐' : '□'}
              </button>
              <button type="button" title="Close"
                aria-label="Close chat"
                onClick={() => setOpen(false)}>×</button>
            </div>
          </div>

          <div className="cc-history" ref={history}
            role="log" aria-live="polite">

            {messages.map((message, index) => (
              <div key={index}
                className={`cc-message cc-${message.role}`}>

                <div className="cc-bubble">
                  {formatText(message.text)}

                  {message.orders?.length > 0 && (
                    <div className="cc-order-list">
                      {message.orders.map(order => (
                        <div className="cc-order-summary"
                          key={order.order_id}>
                          <div className="cc-order-summary-heading">
                            <strong>Order #{order.order_id}</strong>
                            <strong>S${Number(order.total_amount).toFixed(2)}</strong>
                          </div>

                          <div className="cc-status-row">
                            <span className={
                              'cc-status cc-status-' +
                              String(order.order_status).toLowerCase()
                            }>
                              {order.order_status}
                            </span>
                            <span className={
                              'cc-status cc-status-' +
                              String(order.payment_status).toLowerCase()
                            }>
                              {order.payment_status}
                            </span>
                          </div>

                          <div className="cc-order-meta">
                            {order.fulfilment_method === 'Delivery'
                              ? 'Home delivery' : 'Self-collection'}
                            {' · '}
                            {String(order.collection_date || '').slice(0, 10)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}


                  {message.signIn && (
                    <div className="cc-transaction-actions">
                      <Link className="cc-order-button"
                        href="/login" onClick={() => setOpen(false)}>
                        Sign In
                      </Link>
                      <Link className="cc-continue-shopping"
                        href="/register" onClick={() => setOpen(false)}>
                        Create Account
                      </Link>
                    </div>
                  )}

                  {message.profile && (
                    <Link className="cc-order-button"
                      href="/account" onClick={() => setOpen(false)}>
                      My Account
                    </Link>
                  )}

                  {(message.orderLink || message.showOrders) && (
                    <Link className="cc-order-button"
                      href={message.orderLink
                        ? '/account/orders/' + message.orderLink
                        : '/account/orders'}
                      onClick={() => setOpen(false)}>
                      View My Orders →
                    </Link>
                  )}

                  {message.confirm &&
                    index === messages.length - 1 &&
                    transaction.current?.ready && (
                      <div className="cc-transaction-actions">
                        <button type="button"
                          className="cc-order-button"
                          disabled={loading}
                          onClick={() => ask('Confirm')}>
                          Confirm
                        </button>
                        <button type="button"
                          className="cc-transaction-secondary"
                          disabled={loading}
                          onClick={() => ask('Never mind')}>
                          Do Not Proceed
                        </button>
                      </div>
                  )}


                  {message.order && (
                    <div className="cc-product cc-confirmed">
                      <small className="cc-eyebrow">ORDER RECEIVED</small>
                      <strong className="cc-product-name">
                        Order #{message.order.order_id}
                      </strong>

                      <div className="cc-price-row">
                        <span>{message.order.product_name}</span>
                        <span>× {message.order.quantity}</span>
                      </div>

                      <div className="cc-price-row">
                        <span>{message.order.fulfilment_method}</span>
                        <span>{String(message.order.collection_date || '').slice(0, 10)}</span>
                      </div>

                      <div className="cc-total">
                        <span>Order total</span>
                        <strong>S${Number(message.order.total_amount).toFixed(2)}</strong>
                      </div>

                      <div className="cc-status-row">
                        <span className={'cc-status cc-status-' +
                          String(message.order.order_status).toLowerCase()}>
                          {message.order.order_status}
                        </span>
                        <span className={'cc-status cc-status-' +
                          String(message.order.payment_status).toLowerCase()}>
                          {message.order.payment_status}
                        </span>
                      </div>

                      <Link className="cc-order-button"
                        href="/account/orders"
                        onClick={() => setOpen(false)}>
                        View My Orders →
                      </Link>

                      <Link className="cc-continue-shopping"
                        href="/"
                        onClick={() => setOpen(false)}>
                        Continue Shopping
                      </Link>
                    </div>
                  )}

                  {message.calculations?.filter(c => c.available)
                    .map((c, i) => (
                      <div className="cc-product" key={i}>
                        <small className="cc-eyebrow">YOUR ORDER ESTIMATE</small>
                        <strong className="cc-product-name">{c.product_name}</strong>
                        <small className="cc-product-note">Handcrafted · Made to order</small>

                        <div className="cc-price-row">
                          <span>{c.quantity} × S${(c.subtotal / c.quantity).toFixed(2)}</span>
                          <span>S${c.subtotal.toFixed(2)}</span>
                        </div>

                        <div className="cc-price-row">
                          <span>{c.delivery_fee ? 'Delivery' : 'Self-collection'}</span>
                          <span>{c.delivery_fee ? `S$${c.delivery_fee.toFixed(2)}` : 'Complimentary'}</span>
                        </div>

                        <div className="cc-total">
                          <span>Estimated total</span>
                          <strong>S${c.total.toFixed(2)}</strong>
                        </div>

                        {completedEstimates.includes(`${index}-calc-${i}`) ? (
                          <div className="cc-order-placed">
                            ✓ Order placed
                          </div>
                        ) : (
                          <Link className="cc-order-button"
                            href={c.order_url}
                            onClick={() => prepareCheckout(c, `${index}-calc-${i}`)}>
                            Proceed to Order →
                          </Link>
                        )}

                        <small className="cc-product-note">
                          Minimum two days' advance notice.
                        </small>
                      </div>
                    ))}

                  {!message.calculations?.some(c => c.available) &&
                    message.products?.map(product => (
                      <div className="cc-product" key={product.product_id}>
                        <small className="cc-eyebrow">OUR COLLECTION</small>
                        <strong className="cc-product-name">{product.name}</strong>
                        <small className="cc-product-note">Freshly made to order</small>
                        <strong className="cc-product-price">S${product.price.toFixed(2)}</strong>
                        {completedEstimates.includes(`${index}-product-${product.product_id}`) ? (
                          <div className="cc-order-placed">✓ Order placed</div>
                        ) : (
                          <Link className="cc-order-button" href={product.order_url}
                            onClick={() => prepareCheckout(product, `${index}-product-${product.product_id}`)}>
                            View chocolate
                          </Link>
                        )}
                      </div>
                    ))}

                  {!!message.sources?.length && (
                    <></>
                  )}
                </div>
              </div>
            ))}

            {messages.length === 1 && (
              <div className="cc-suggestions">
                {suggestions.map(text => (
                  <button type="button" key={text}
                    onClick={() => ask(text)}>{text}</button>
                ))}
              </div>
            )}

            {loading && (
              <div className="cc-message cc-assistant">
                <div className="cc-bubble cc-loading">
                  <span/><span/><span/>
                  <small>Preparing your answer</small>
                </div>
              </div>
            )}
          </div>

          <form className="cc-form"
            onSubmit={event => {
              event.preventDefault()
              ask(query)
            }}>

            <div className="cc-input-row">
              <textarea value={query}
                rows={2}
                maxLength={500}
                aria-label="Your message"
                placeholder="Ask me about chocolates..."
                onChange={event => setQuery(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey &&
                      !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    ask(query)
                  }
                }}/>

              {loading ? (
                <button type="button"
                  title="Stop response"
                  aria-label="Stop response"
                  disabled={transactionBusy} onClick={cancelResponse}>■</button>
              ) : (
                <button type="submit"
                  aria-label="Send message"
                  disabled={query.trim().length < 3}>↑</button>
              )}
            </div>

            {confirmClear && (
              <div className="cc-clear-confirmation"
                role="group" aria-label="Confirm clear chat">
                <strong>Start a new conversation?</strong>
                <span>Your current conversation will be cleared.</span>
                <div className="cc-clear-actions">
                  <button type="button"
                    onClick={() => setConfirmClear(false)}>
                    Keep chat
                  </button>
                  <button type="button"
                    className="cc-clear-primary"
                    disabled={transactionBusy} onClick={clearChat}>
                    Clear conversation
                  </button>
                </div>
              </div>
            )}

            <div className="cc-bottom-bar">
              <small></small>
              <button type="button"
                className="cc-clear-link"
                disabled={transactionBusy || (messages.length <= 1 && !loading)}
                onClick={() => setConfirmClear(!confirmClear)}>
                Clear chat
              </button>
            </div>
          </form>

          <div className="cc-resize"
            title="Drag to resize"
            onPointerDown={event => startInteraction(event, 'resize')}
            onPointerMove={moveInteraction}
            onPointerUp={stopInteraction}
            onPointerCancel={stopInteraction}/>
        </section>
      )}
    </div>
  )
}
