// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StreamCard } from '../src/components/StreamCard';
import { READ_ONLY_REASON } from '../src/components/ReadOnly';
import { RPC_URL } from '../src/lib/network';
import type { Position } from '../src/lib/positions';

const SENDER = 'GBRPYHIL2CI3WHZDTOOQFC6EB4KJJGUJSY3NXMOCLWEZDTWE47XLNZT7';
const RECIPIENT = 'GCKFBEIYTKP5RDBQMUQ5G5NB5Z7F6T5XHKXVZX4MKZVNQPRJVKQKJT3L';

let walletAddress: string | null = RECIPIENT;
let card: { data: Record<string, unknown> | null; loadError: unknown; isLoading: boolean };
let tokenMetadataState: Record<string, unknown> = { status: 'idle' };

vi.mock('@sororail/sdk', async () => {
  const { fromStroops } = await import('./sdk-amounts');
  class StreamClient {}
  class SigningError extends Error {}
  return { StreamClient, SigningError, fromStroops };
});

vi.mock('@/lib/wallet', () => ({
  useWallet: () => ({ address: walletAddress, signer: {} }),
}));

vi.mock('@/hooks/useTokenMetadata', () => ({
  useTokenMetadata: () => tokenMetadataState,
}));

vi.mock('@/hooks/usePositionCard', () => ({
  usePositionCard: () => ({ ...card, client: {}, refresh: vi.fn() }),
}));

vi.mock('@/components/PositionRegistry', () => ({
  usePositionPolling: () => {},
  PositionHeader: () => <div>Stream card</div>,
}));

const position: Position = {
  kind: 'stream',
  contractId: 'CA' + 'A'.repeat(54),
  label: 'Stream card',
  addedAt: Date.now(),
  network: RPC_URL,
};

beforeEach(() => {
  walletAddress = RECIPIENT;
  tokenMetadataState = { status: 'idle' };
  card = {
    data: {
      sender: SENDER,
      recipient: RECIPIENT,
      ratePerSecond: 1n,
      deposited: 1_000n,
      withdrawn: 0n,
      token: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
      start: 0n,
      stop: 9_999_999_999n,
      cancellable: true,
      cancelledAt: null,
    },
    loadError: null,
    isLoading: false,
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('StreamCard (#439)', () => {
  it("renders a live stream with its status and the recipient's view", () => {
    render(<StreamCard position={position} />);
    expect(screen.getByText('Streaming')).toBeInTheDocument();
    expect(screen.getByText('You receive')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel stream' })).toBeDisabled();
  });

  it('reads the stream without a wallet and makes its actions read-only (#446)', () => {
    walletAddress = null;
    render(<StreamCard position={position} />);
    expect(screen.queryByText(/Connect a wallet to read/)).not.toBeInTheDocument();
    expect(screen.getByText('Streaming')).toBeInTheDocument();
    expect(screen.getByText(READ_ONLY_REASON)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled();
  });

  it('refuses a position from a different network', () => {
    render(<StreamCard position={{ ...position, network: 'https://other.example' }} />);
    expect(screen.getByText('Different network')).toBeInTheDocument();
    expect(screen.queryByText('Streaming')).not.toBeInTheDocument();
  });

  it('shows a skeleton while the stream is loading', () => {
    card = { data: null, loadError: null, isLoading: true };
    render(<StreamCard position={position} />);
    expect(screen.queryByRole('button', { name: 'Withdraw' })).not.toBeInTheDocument();
    expect(screen.queryByText('Streaming')).not.toBeInTheDocument();
  });

  it('marks a cancelled stream and disables its actions', () => {
    card.data = { ...card.data, cancelledAt: 10n };
    render(<StreamCard position={position} />);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Top up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Extend' })).toBeDisabled();
  });

  // The top-up dialog sits over the card, which has its own "Top up" button: scope to the dialog.
  it('allows Top up and Extend only for the sender (#599)', () => {
    walletAddress = RECIPIENT;
    const { rerender } = render(<StreamCard position={position} />);
    expect(screen.getByRole('button', { name: 'Top up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Extend' })).toBeDisabled();
    expect(
      screen.getByText('Only the sender can top up or extend this stream.')
    ).toBeInTheDocument();

    const thirdParty = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
    walletAddress = thirdParty;
    rerender(<StreamCard position={position} />);
    expect(screen.getByRole('button', { name: 'Top up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Extend' })).toBeDisabled();
  });

  it('uses a custom token symbol and decimals (#600, #601)', () => {
    tokenMetadataState = {
      status: 'ready',
      metadata: { symbol: 'USDC', name: 'USD Coin', decimals: 6 },
    };
    card.data = {
      ...card.data,
      token: 'CUSDCXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
      deposited: 1_500_000n,
      withdrawn: 250_000n,
      ratePerSecond: 1_000n,
    };
    render(<StreamCard position={position} />);
    expect(screen.getAllByText('USDC').length).toBeGreaterThan(0);
    expect(screen.getAllByText('1.5').length).toBeGreaterThan(0);
    expect(screen.getAllByText('0.25').length).toBeGreaterThan(0);
  });

  // The top-up dialog sits over the card, which has its own 'Top up' button: scope to the dialog.
  function openTopUp() {
    walletAddress = SENDER; // only the sender may top up (#599)
    render(<StreamCard position={position} />);
    fireEvent.click(screen.getByRole('button', { name: 'Top up' }));
    const dialog = screen.getByRole('dialog');
    return {
      amountInput: within(dialog).getByPlaceholderText('e.g. 10') as HTMLInputElement,
      confirmButton: within(dialog).getByRole('button', { name: 'Top up' }),
      dialog,
    };
  }

  it('validates top-up amount input before enabling confirm (#598)', () => {
    const { amountInput, confirmButton, dialog } = openTopUp();

    // Empty input should disable confirm
    expect(amountInput.value).toBe('');
    expect(confirmButton).toBeDisabled();

    // Negative input should show an error
    fireEvent.change(amountInput, { target: { value: '-10' } });
    expect(within(dialog).getByText('Amount must be positive')).toBeInTheDocument();
    expect(confirmButton).toBeDisabled();

    // Valid input should enable confirm and clear the error
    fireEvent.change(amountInput, { target: { value: '10.0000001' } });
    expect(within(dialog).queryByText(/Please enter|must be positive/)).not.toBeInTheDocument();
    expect(confirmButton).not.toBeDisabled();

    // Clearing the field disables it again
    fireEvent.change(amountInput, { target: { value: '' } });
    expect(confirmButton).toBeDisabled();
  });

  it('handles large and small top-up amounts with precision (#598)', () => {
    const { amountInput, confirmButton } = openTopUp();

    // 7-decimal precision
    fireEvent.change(amountInput, { target: { value: '0.0000001' } });
    expect(confirmButton).not.toBeDisabled();

    // large amount
    fireEvent.change(amountInput, { target: { value: '1000000' } });
    expect(confirmButton).not.toBeDisabled();
  });
});
