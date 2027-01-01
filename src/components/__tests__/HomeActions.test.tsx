import { vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import CircularBuy from '../CircularBuy';
import GamePromo from '../GamePromo';

describe('Homepage actions', () => {
  it('links the named token badge to the buy page', () => {
    render(<CircularBuy />);
    const buy = screen.getByRole('link', { name: 'Buy Lil Turtle ($LILTURTLE)' });
    expect(buy).toHaveAttribute('href', '/buy');
    expect(buy).toHaveTextContent('LIL TURTLE • $LILTURTLE');
  });

  it('plays the trailer on demand and leaves the arrow keys to the player', () => {
    render(<GamePromo />);
    const player = screen.getByLabelText('Turbo Shell launch trailer') as HTMLVideoElement;
    const play = vi.spyOn(player, 'play').mockResolvedValue(undefined);
    expect(player).toHaveAttribute('src', '/turbo-shell/trailer.mp4');
    expect(player).toHaveAttribute('poster', '/turbo-shell/trailer.webp');
    expect(player.preload).toBe('none');
    expect(player.autoplay).toBe(false);
    expect(player.playsInline).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Watch trailer/ }));
    expect(play).toHaveBeenCalledOnce();
    expect(player.controls).toBe(true);
    fireEvent.keyDown(player, { key: 'ArrowRight' });
    expect(player).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Next slide'));
    expect(player).not.toBeInTheDocument();
    expect(screen.getByLabelText('Show screenshot 1')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByLabelText('Show trailer'));
    expect(screen.getByRole('button', { name: /Watch trailer/ })).toBeVisible();
  });

  it('wraps gallery navigation and supports keyboard and thumbnail selection', () => {
    render(<GamePromo />);
    const shot = (n: number) => screen.getByRole('button', { name: `Show screenshot ${n}` });
    expect(screen.getByLabelText('Show trailer')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByLabelText('Previous slide'));
    expect(shot(4)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(shot(4), { key: 'ArrowRight' });
    expect(screen.getByLabelText('Show trailer')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(shot(2));
    const preview = within(screen.getByRole('figure'));
    expect(preview.getByRole('img')).toHaveAccessibleName(/Mini or Crown/);
    expect(screen.getByRole('link', { name: 'Play Turbo Shell' })).toHaveAttribute('href', '/play');
  });
});
