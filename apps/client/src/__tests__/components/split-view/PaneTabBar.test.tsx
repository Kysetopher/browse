import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PaneTabBar from '@/components/split-view/PaneTabBar';
import type { TabItem } from '@/types/split-view';

const tabs: TabItem[] = [
  { id: 'a', name: 'Alpha', path: '/a', type: 'folder' },
  { id: 'b', name: 'Beta', path: '/b', type: 'folder' },
  { id: 'c', name: 'Gamma', path: '/c', type: 'folder' },
];

const renderBar = (overrides: Partial<React.ComponentProps<typeof PaneTabBar>> = {}) =>
  render(
    <PaneTabBar
      groupId="g"
      tabs={tabs}
      activeTabId="a"
      isActiveGroup
      canClose
      onSwitchTab={vi.fn()}
      onCloseTab={vi.fn()}
      onAddTab={vi.fn()}
      onCloseGroup={vi.fn()}
      onFocus={vi.fn()}
      {...overrides}
    />,
  );

// The tab's right-click menu is the shared PointMenu (@chris/ui); t() returns the key's last segment.
describe('PaneTabBar tab menu', () => {
  it('opens on right-click with the tab actions', async () => {
    renderBar();
    fireEvent.contextMenu(screen.getByText('Alpha'));
    expect(await screen.findByRole('menu')).toBeInTheDocument();
    for (const label of [
      'pinTab',
      'duplicateTab',
      'closeTab',
      'closeOtherTabs',
      'closeTabsToRight',
      'closeAllTabs',
    ])
      {expect(screen.getByRole('menuitem', { name: label })).toBeInTheDocument();}
  });

  it('runs the picked action for that tab and closes', async () => {
    const onCloseOtherTabs = vi.fn();
    renderBar({ onCloseOtherTabs });
    fireEvent.contextMenu(screen.getByText('Beta'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'closeOtherTabs' }));
    expect(onCloseOtherTabs).toHaveBeenCalledWith('b');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('disables what does not apply: nothing to the right of the last tab', async () => {
    renderBar();
    fireEvent.contextMenu(screen.getByText('Gamma'));
    expect(await screen.findByRole('menuitem', { name: 'closeTabsToRight' })).toHaveAttribute(
      'data-disabled',
    );
  });
});
