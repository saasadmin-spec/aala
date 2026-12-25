import type { DomainEvent, EventOf } from '../schemas/events';

/** Olayın aylık sayaçlara (`stats/{YYYY-MM}`) katkısı. İptalde aynı değerler eksiltilir. */
export function statsIncrements(event: DomainEvent): Record<string, number> {
  switch (event.type) {
    case 'calving':
      return { calvings: 1 };
    case 'insemination':
    case 'natural_service':
      return { inseminations: 1 };
    case 'pregnancy_check':
      return (event as EventOf<'pregnancy_check'>).payload.result === 'positive'
        ? { pregnancies: 1 }
        : {};
    case 'abortion':
      return { abortions: 1 };
    case 'treatment':
      return { treatments: (event.animalIds ?? []).length };
    case 'death':
      return { deaths: (event.animalIds ?? []).length };
    case 'sale':
      return { sales: (event.animalIds ?? []).length };
    case 'milk_session': {
      const { measurements } = (event as EventOf<'milk_session'>).payload;
      return { milkLiters: measurements.reduce((sum, m) => sum + m.liters, 0) };
    }
    case 'herd_milk_total':
      return { herdMilkLiters: (event as EventOf<'herd_milk_total'>).payload.liters };
    default:
      return {};
  }
}

export const statsPath = (event: DomainEvent): string => `stats/${event.date.slice(0, 7)}`;
