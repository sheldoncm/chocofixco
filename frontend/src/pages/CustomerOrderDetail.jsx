import './CustomerOrderDetail.css'
import { useState, useEffect } from 'react'
import { Link } from 'wouter'
import axios from 'axios'
import { money, fulfilment, apiError, earliestOrderDate } from '../utils/orders'

// LEARNING NOTE: DYNAMIC ROUTES AND PROPS
// Wouter passes the order ID through route parameters.
// The backend independently verifies order ownership.

export default function CustomerOrderDetail(props) {
  const id = props.params.id

  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState({})

  function beginEdit() {
    setError('')
    setNotice('')
    setConfirmCancel(false)
    setForm({
      quantity: String(data.items[0].quantity),
      fulfilment_method: data.order.fulfilment_method,
      collection_date: String(data.order.collection_date).slice(0, 10),
      delivery_address: data.order.delivery_address || '',
      postal_code: data.order.postal_code || ''
    })
    setEditing(true)
  }

  function change(event) {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, [name]: value }))
  }

  async function updateOrder(cancel = false) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')

    try {
      const url = '/api/customer/orders/' + id

      if (cancel) {
        await axios.delete(url)
      } else {
        await axios.put(url, form)
      }

      const response = await axios.get(url)
      setData(response.data)
      setEditing(false)
      setConfirmCancel(false)
      setNotice(cancel
        ? 'Your order has been cancelled.'
        : 'Your order has been updated.')
    } catch (error) {
      setError(apiError(error))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    axios.get('/api/customer/orders/' + id, {
      signal: controller.signal
    })
      .then(response => setData(response.data))
      .catch(error => {
        if (!axios.isCancel(error)) setError(apiError(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id])

  if (loading) {
    return <p className="management-page">Loading order...</p>
  }

  if (!data) {
    return (
      <section className="management-page">
        <h1>Order unavailable</h1>
        <p role="alert">{error || 'Order not found.'}</p>
        <Link href="/account/orders">Back to My Orders</Link>
      </section>
    )
  }

  const { order, items } = data
  const canModify = order.order_status === 'Pending' &&
    order.payment_status === 'Unpaid'

  const editTotal = Number(items[0]?.unit_price || 0) *
    Number(form.quantity || 0) +
    (form.fulfilment_method === 'Delivery' ? 10 : 0)
  const delivery = order.fulfilment_method === 'Delivery'

  const details = [
    ['Order reference', '#' + order.order_id],
    ['Order date', String(order.order_date).slice(0, 10)],
    ['Fulfilment', fulfilment(order.fulfilment_method)],
    [delivery ? 'Delivery date' : 'Collection date',
      String(order.collection_date || '').slice(0, 10)],
    ...(delivery ? [
      ['Delivery address', order.delivery_address],
      ['Postal code', order.postal_code]
    ] : []),
    ['Order status', order.order_status],
    ['Payment status', order.payment_status],
    ['Delivery fee', money(order.delivery_fee)],
    ['Grand total', money(order.total_amount)]
  ]

  return (
    <section className="order-confirmation customer-order-detail">
      <p className="boutique-label">MY ORDERS</p>
      <h1>Order #{order.order_id}</h1>

      <div className="confirmation-details">
        {details.map(([label, value]) => (
          <p key={label}>
            <strong>{label}:</strong> {value}
          </p>
        ))}
      </div>

      <h2 className="mt-4">Your Chocolates</h2>

      <div className="table-responsive">
        <table className="table">
          <thead>
            <tr>
              <th>Chocolate</th>
              <th>Quantity</th>
              <th>Unit price</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {items.map(item => (
              <tr key={item.product_id}>
                <td>{item.name}</td>
                <td>{item.quantity}</td>
                <td>{money(item.unit_price)}</td>
                <td>{money(
                  Number(item.unit_price) * Number(item.quantity)
                )}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>


      {error && <div className="alert alert-danger" role="alert">
        {error}
      </div>}

      {notice && <div className="alert alert-success" role="status">
        {notice}
      </div>}

      {canModify && !editing && !confirmCancel && (
        <div className="customer-order-actions">
          {items.length === 1 && (
            <button type="button" className="btn btn-outline-dark"
              disabled={busy} onClick={beginEdit}>
              Edit Order
            </button>
          )}
          <button type="button" className="btn btn-outline-danger"
            disabled={busy}
            onClick={() => setConfirmCancel(true)}>
            Cancel Order
          </button>
        </div>
      )}

      {editing && canModify && (
        <form className="checkout-form customer-edit-form"
          onSubmit={event => {
            event.preventDefault()
            updateOrder()
          }}>

          <h2>Edit Your Order</h2>

          <label htmlFor="edit-quantity">Quantity</label>
          <input id="edit-quantity" name="quantity"
            type="number" min="1" max="10"
            value={form.quantity} onChange={change} required />

          <label htmlFor="edit-method">Fulfilment method</label>
          <select id="edit-method" name="fulfilment_method"
            className="form-select"
            value={form.fulfilment_method} onChange={change}>
            <option value="Collection">Self Collection — Free</option>
            <option value="Delivery">Home Delivery — S$10</option>
          </select>

          <label htmlFor="edit-date">Preferred date</label>
          <input id="edit-date" name="collection_date"
            type="date" min={earliestOrderDate()}
            value={form.collection_date} onChange={change} required />

          {form.fulfilment_method === 'Delivery' && (
            <>
              <label htmlFor="edit-address">Delivery address</label>
              <input id="edit-address" name="delivery_address"
                minLength={5} maxLength={255}
                value={form.delivery_address}
                onChange={change} required />

              <label htmlFor="edit-postal">Postal code</label>
              <input id="edit-postal" name="postal_code"
                pattern="[0-9]{6}" maxLength={6}
                value={form.postal_code}
                onChange={change} required />
            </>
          )}

          <div className="checkout-total">
            <span>Updated total</span>
            <strong>{money(editTotal)}</strong>
          </div>

          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-dark"
              disabled={busy}>
              {busy ? 'Saving...' : 'Save Changes'}
            </button>
            <button type="button" className="btn btn-outline-secondary"
              disabled={busy} onClick={() => setEditing(false)}>
              Discard Changes
            </button>
          </div>
        </form>
      )}

      {confirmCancel && canModify && (
        <div className="customer-cancel-panel">
          <h2 className="h5">Cancel this order?</h2>
          <p>This action cannot be undone.</p>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-danger"
              disabled={busy} onClick={() => updateOrder(true)}>
              {busy ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
            <button type="button" className="btn btn-outline-secondary"
              disabled={busy} onClick={() => setConfirmCancel(false)}>
              Keep Order
            </button>
          </div>
        </div>
      )}

      <Link href="/account/orders" className="boutique-button">
        Back to My Orders
      </Link>
    </section>
  )
}
