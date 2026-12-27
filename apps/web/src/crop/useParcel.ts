import { useCallback, useEffect, useState } from 'react';
import {
  can,
  type DomainEvent,
  type FeedItem,
  type Lease,
  type Parcel,
  type Role,
  type Season,
  type Task,
} from '@suru/domain';
import {
  readLeases,
  readParcelEvents,
  readParcels,
  readParcelTasks,
  readSeasons,
} from '../data/crop';
import { readFeedItems } from '../data/feed';
import { db } from '../firebase/client';

export interface ParcelData {
  parcels: Parcel[];
  seasons: Season[];
  events: DomainEvent[];
  tasks: Task[];
  leases: Lease[];
  feeds: FeedItem[];
}

/** Bir tarla ekranının okumaları. Her yazmadan sonra yerel önbellekten tazelenir. */
export function useParcel(tenantId: string, parcelId: string, role: Role) {
  const [data, setData] = useState<ParcelData>();
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const reload = useCallback(() => {
    Promise.all([
      readParcels(db, tenantId),
      readSeasons(db, tenantId),
      readParcelEvents(db, tenantId, parcelId),
      readParcelTasks(db, tenantId, parcelId),
      can(role, 'finance.read') ? readLeases(db, tenantId) : Promise.resolve([]),
      readFeedItems(db, tenantId),
    ]).then(
      ([parcels, seasons, events, tasks, leases, feeds]) =>
        setData({ parcels, seasons, events, tasks, leases, feeds }),
      fail,
    );
  }, [tenantId, parcelId, role, fail]);
  useEffect(reload, [reload]);
  /** Yazma yerel önbelleğe hemen işlenir; sunucu onayı beklenmez. */
  const run = useCallback(
    (server: Promise<void> | undefined) => {
      server?.catch(fail);
      reload();
    },
    [reload, fail],
  );
  return { data, failed, run };
}
