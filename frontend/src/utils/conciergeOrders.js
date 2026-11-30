import axios from 'axios'
import { earliestOrderDate, money } from './orders'

const base = '/api/customer/orders'

export function isOrderInstruction(text) {
  return /\b(?:my orders?|recent orders?|order history|cancel|modify|edit|update|change order|place (?:an?|the|my) order|order them|order it|purchase|buy|proceed|go ahead)\b/i.test(text)
    || Boolean(orderReference(text))
}

function orderReference(text) {
  const match = text.match(
    /(?:\b(?:order|oder|ordr)\s*(?:number\s*)?#?\s*|#)(\d+)\b/i
  )
  return match ? Number(match[1]) : null
}

function quantityChange(text) {
  const additional = text.match(
    /\b(?:add|increase by)\s+(\d+)\b/i
  )
  if (additional) return { additional: Number(additional[1]) }

  const absolute = text.match(
    /\b(?:need|want|make it|change to|quantity(?: to)?|set to)\s+(?:to have\s+)?(\d+)\b/i
  ) || text.match(/\b(\d+)\s+(?:units?|quantity|pieces?)\b/i)

  return absolute ? { quantity: Number(absolute[1]) } : null
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value >= earliestOrderDate()
}

function result(answer, draft = null, extra = {}) {
  return { answer, draft, ...extra }
}

function mergeDetails(draft, intent) {
  if (Number.isInteger(intent.quantity) &&
      intent.quantity >= 1 && intent.quantity <= 10) {
    draft.quantity = intent.quantity
  }

  if (['Collection', 'Delivery'].includes(intent.fulfilment)) {
    draft.fulfilment_method = intent.fulfilment
  }

  if (intent.date) draft.collection_date = intent.date
  if (intent.address) draft.delivery_address = intent.address
  if (intent.postal_code) draft.postal_code = intent.postal_code

  return draft
}

function missingDetails(draft) {
  if (!draft.quantity) {
    return 'How many would you like?'
  }

  if (!draft.fulfilment_method) {
    return 'Would you prefer complimentary self-collection or delivery at S$10?'
  }

  if (!validDate(draft.collection_date)) {
    return `Which date would you prefer? The earliest available date is ${earliestOrderDate()}. Please enter your preferred date as YYYY-MM-DD.`
  }

  if (draft.fulfilment_method === 'Delivery') {
    if (!draft.delivery_address ||
        draft.delivery_address.length < 5) {
      return 'What is your delivery address?'
    }

    if (!/^\d{6}$/.test(draft.postal_code || '')) {
      return 'What is your six-digit postal code?'
    }
  }

  return null
}

function review(draft) {
  const fee = draft.fulfilment_method === 'Delivery' ? 10 : 0
  const total = Number(draft.unit_price) * draft.quantity + fee

  return result(
    `${draft.action === 'update'
      ? `Please review the changes to order #${draft.order_id}.`
      : 'Please review your order.'}\n\n` +
    `**${draft.product_name}** × ${draft.quantity}\n` +
    `Fulfilment: ${draft.fulfilment_method}\n` +
    `Date: ${draft.collection_date}\n` +
    (fee
      ? `Address: ${draft.delivery_address}, ${draft.postal_code}\n`
      : '') +
    `Delivery fee: ${money(fee)}\n` +
    `**Total: ${money(total)}**\n\n` +
    'Please confirm to continue.',
    { ...draft, ready: true },
    { confirm: true }
  )
}

export async function handleOrderInstruction({
  text, user, context, draft
}) {
  if (!user) {
    return result(
      'Please sign in or create an account so I can assist with your orders.',
      draft,
      { signIn: true }
    )
  }

  if (draft && /^(never mind|discard|stop|no|do not proceed)$/i.test(text.trim())) {
    return result('No changes have been made. How else may I help?')
  }

  // A confirmed transaction uses the exact reviewed draft.
  // The AI model cannot change it during execution.
  if (draft?.ready &&
      /^(yes|confirm|confirm order|confirm changes|confirm cancellation|yes, confirm)[.!]?$/i.test(text.trim())) {

    if (draft.action === 'create') {
      const profile = (await axios.get('/api/auth/me')).data.user

      if (!profile?.full_name || !profile?.email) {
        return result(
          'Please complete your name and email in My Account before placing your order.',
          draft,
          { profile: true }
        )
      }

      const response = await axios.post(
        '/api/order/' + draft.product_id,
        {
          ...draft,
          full_name: profile.full_name,
          email: profile.email,
          phone: profile.phone || ''
        }
      )

      return result(
        'Thank you for choosing ChocoFixCo! Your order has been successfully placed.',
        null,
        { order: response.data }
      )
    }

    if (draft.action === 'update') {
      await axios.put(base + '/' + draft.order_id, draft)

      const saved = (await axios.get(
        base + '/' + draft.order_id
      )).data

      if (Number(saved.items?.[0]?.quantity) !== Number(draft.quantity)) {
        return result(
          'The requested quantity could not be verified. Please check My Orders.',
          null,
          { orderLink: draft.order_id }
        )
      }

      return result(
        `Your order #${draft.order_id} has been updated successfully.`,
        null,
        {
          orderLink: draft.order_id,
          orders: [saved.order]
        }
      )
    }

    if (draft.action === 'cancel') {
      await axios.delete(base + '/' + draft.order_id)

      return result(
        `Your order #${draft.order_id} has been cancelled successfully.`,
        null,
        {
          orderLink: draft.order_id,
          orders: [(await axios.get(
            base + '/' + draft.order_id
          )).data.order]
        }
      )
    }
  }

  const { data: intent } = await axios.post(
    '/api/ai/order-intent',
    {
      query: text,
      activeAction: draft?.action
    },
    { timeout: 90000 }
  )

  const explicitId = orderReference(text) ||
    (quantityChange(text) ? context.order_id : null)
  const change = quantityChange(text)

  const action = draft?.action ||
    (explicitId && change ? 'update' : intent.action)

  if (explicitId) intent.order_id = explicitId

  if (action === 'chat') return null

  if (action === 'read') {
    const { data } = await axios.get(base)

    if (!data.orders.length) {
      return result('You have no orders yet.')
    }

    return result(
      'Here are your recent orders:',
      null,
      {
        showOrders: true,
        orders: data.orders.slice(0, 5)
      }
    )
  }

  let next = draft ? { ...draft, ready: false } : { action }

  if (action === 'create' && !next.product_id) {
    if (!context.product_id) {
      return null
    }

    const { data } = await axios.get(
      '/api/order/' + context.product_id
    )

    next = {
      ...next,
      product_id: Number(data.product.product_id),
      product_name: data.product.name,
      unit_price: Number(data.product.price),
      quantity: context.quantity || 0,
      fulfilment_method:
        context.delivery === true ? 'Delivery' :
        context.delivery === false ? 'Collection' : ''
    }
  }

  if (['update', 'cancel'].includes(action) && !next.order_id) {
    const id = Number(intent.order_id)

    if (!Number.isSafeInteger(id) || id < 1) {
      return result('Which order number would you like me to help with?', next)
    }

    const { data } = await axios.get(base + '/' + id)

    if (data.order.order_status !== 'Pending' ||
        data.order.payment_status !== 'Unpaid') {
      return result('Only pending, unpaid orders can be changed or cancelled.')
    }

    next = {
      ...next,
      ...data.order,
      order_id: id
    }

    if (action === 'cancel') {
      return result(
        `Please confirm cancellation of order #${id}, valued at ${money(data.order.total_amount)}. This cannot be undone.`,
        { ...next, ready: true },
        { confirm: true }
      )
    }

    if (data.items.length !== 1) {
      return result('Please contact us to edit a multi-product order.')
    }

    next = {
      ...next,
      quantity: Number(data.items[0].quantity),
      product_name: data.items[0].name,
      unit_price: Number(data.items[0].unit_price)
    }
  }

  if (action === 'cancel') {
    return result(
      `Please confirm cancellation of order #${next.order_id}.`,
      { ...next, ready: true },
      { confirm: true }
    )
  }

  if (action === 'update' && change) {
    const quantity = change.additional !== undefined
      ? Number(next.quantity) + change.additional
      : change.quantity

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return result('Please choose a quantity between 1 and 10.', next)
    }

    intent.quantity = quantity
  }

  next = mergeDetails(next, intent)

  const missing = missingDetails(next)

  if (missing) return result(missing, next)

  return review(next)
}
