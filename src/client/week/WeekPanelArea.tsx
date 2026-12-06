import { useQuery } from '@tanstack/react-query';
import {
  createContext,
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { meQuery } from '../api.ts';
import { headerSearchMedia, useMediaQuery } from '../media.ts';
import { usePanelState } from './panel-state.ts';
import { type PanelDropSource, WeekPanel } from './WeekPanel.tsx';

/** What the page beside the week panel tells the panel. */
export type WeekPanelPage = {
  /** The items of the page that the user can drop on the panel. */
  source?: PanelDropSource;
  /** Runs just before the panel opens or closes. */
  beforeToggle?: () => void;
};

type WeekPanelContextValue = {
  open: boolean;
  setPage: Dispatch<SetStateAction<RefObject<WeekPanelPage> | null>>;
};

const WeekPanelContext = createContext<WeekPanelContextValue>({ open: false, setPage: () => {} });

/**
 * The width that the week panel takes beside the page: the handle when closed, and the
 * handle, the gap, the panel, and the right padding when open. The header always leaves the
 * room of the closed panel on its right, so that it lines up with the page while the panel is
 * closed and stays in place when the panel opens.
 */
const closedSpace = '2.75rem';
const openSpace = 'calc(var(--week-panel-width) + 3.75rem)';

/**
 * The header, and below it the page with the week panel on its right. The page area is a
 * CSS container, so the page can lay itself out by its own width. The panel shows only to
 * logged-in users on wide screens.
 */
export function WeekPanelArea(props: { show: boolean; header: ReactNode; children: ReactNode }) {
  const { show, header, children } = props;
  const user = useQuery(meQuery).data?.user;
  const wide = useMediaQuery(headerSearchMedia);
  const visible = show && wide && !!user;
  const panel = usePanelState();
  const [page, setPage] = useState<RefObject<WeekPanelPage> | null>(null);
  const open = visible && panel.open;
  const source = page?.current.source;
  const context = useMemo(() => ({ open, setPage }), [open]);

  return (
    <WeekPanelContext value={context}>
      <div
        style={
          {
            '--week-panel-space': visible ? (open ? openSpace : closedSpace) : '0px',
            '--week-panel-header-space': visible ? closedSpace : '0px',
          } as CSSProperties
        }
      >
        {header}
        <div className="flex items-start">
          <div className="@container min-w-0 flex-1">{children}</div>
          {visible && (
            <WeekPanel
              panel={panel}
              // The page's latest items, which can change without a render of the panel.
              source={source && { ...source, toEntry: (key) => page?.current.source?.toEntry(key) }}
              beforeToggle={() => page?.current.beforeToggle?.()}
            />
          )}
        </div>
      </div>
    </WeekPanelContext>
  );
}

/**
 * Connects a page to the week panel beside it. Returns whether the panel is open.
 * Call it in one component of the page at a time.
 */
export function useWeekPanel(page: WeekPanelPage = {}): { open: boolean } {
  const { open, setPage } = useContext(WeekPanelContext);
  const latest = useRef(page);
  useLayoutEffect(() => {
    latest.current = page;
  });
  const register = useCallback(() => {
    setPage(latest);
    return () => setPage((current) => (current === latest ? null : current));
  }, [setPage]);
  useLayoutEffect(register, [register]);
  return { open };
}
