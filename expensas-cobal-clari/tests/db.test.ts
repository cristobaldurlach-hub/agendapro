import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { calculate } from '../src/lib/calc';
import * as db from '../src/lib/db';
import { cloneInput, sampleInput } from '../src/lib/sample';

describe('historial en IndexedDB', () => {
  it('guarda, recupera, duplica sin modificar el original, persiste tras reconectar', async () => {
    const input = sampleInput();
    await db.putMonth({ ...input, id: 'dic', result: calculate(input), createdAt: 'x', updatedAt: 'x' });
    const copy = cloneInput((await db.getMonth('dic'))!, 2027, 1);
    copy.clari.incomes[0].amount = '2000000';
    await db.putMonth({ ...copy, id: 'ene', result: calculate(copy), createdAt: 'y', updatedAt: 'y' });

    db._resetConnection(); // simula cerrar y volver a abrir la app
    const all = await db.listMonths();
    expect(all.map((m) => m.id)).toEqual(['ene', 'dic']);
    const dic = await db.getMonth('dic');
    expect(dic!.clari.incomes[0].amount).toBe('1800000');
    expect(dic!.result.shareClari).toBe('157337.55');
    expect(dic!.cobal.expenses.length).toBe(3);
    expect((await db.findByPeriod(2027, 1))!.id).toBe('ene');
    await db.deleteMonth('ene');
    expect((await db.listMonths()).length).toBe(1);
  });
});
