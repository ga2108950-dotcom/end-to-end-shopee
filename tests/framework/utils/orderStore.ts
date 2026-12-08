import fs from 'fs';
import path from 'path';

const storePath = path.resolve(__dirname, '../../../.tmp/order.json');

export type OrderStore = {
  lastOrderId?: string;
};

export function saveOrderId(orderId: string) {
  const data: OrderStore = { lastOrderId: orderId };
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function loadOrderId(): string | undefined {
  try {
    const raw = fs.readFileSync(storePath, 'utf-8');
    const parsed = JSON.parse(raw) as OrderStore;
    return parsed.lastOrderId;
  } catch {
    return undefined;
  }
}
