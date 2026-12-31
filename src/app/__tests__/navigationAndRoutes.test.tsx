import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/AppProviders';
import { AppRouter } from '@/app/Router';

function renderAtRoute(initialEntry: string) {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AppProviders>
        <AppRouter />
      </AppProviders>
    </MemoryRouter>
  );
}

describe('LANDX 16 routes and Kurla East / Kurla West Pilot workflows', () => {
  const routesToVerify: Array<{ path: string; heading: RegExp }> = [
    { path: '/', heading: /MMR Real Estate Market/i },
    { path: '/market-overview', heading: /Market Overview — Kurla Pilot & MMR/i },
    { path: '/localities/kurla-east', heading: /Kurla East — Locality Intelligence/i },
    { path: '/localities/kurla-west', heading: /Kurla West — Locality Intelligence/i },
    { path: '/marketplace', heading: /Property Marketplace/i },
    { path: '/properties/demo-kurla-01', heading: /2 BHK Corner Unit/i },
    { path: '/calculator', heading: /Investment Calculator/i },
    { path: '/compare', heading: /Property Comparison/i },
    { path: '/intelligence', heading: /Investment Intelligence Scanner/i },
    { path: '/map', heading: /Map Explorer — Mumbai Metropolitan Region/i },
    { path: '/owner', heading: /Owner Portal/i },
    { path: '/builder', heading: /Builder Portal/i },
    { path: '/investor', heading: /Investor Dashboard/i },
    { path: '/watchlist', heading: /Watchlist/i },
    { path: '/enquiries', heading: /Enquiries & Site Visits/i },
    { path: '/settings', heading: /Profile & Settings/i },
    { path: '/admin', heading: /Admin Dashboard — Data Ingestion & Governance/i },
    { path: '/login', heading: /Sign In to LANDX/i },
    { path: '/register', heading: /Create LANDX Account/i },
    { path: '/reset-password', heading: /Password Recovery/i },
  ];

  it.each(routesToVerify)('renders route $path cleanly', ({ path, heading }) => {
    renderAtRoute(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('shows live observation coverage instead of synthetic market index figures', () => {
    renderAtRoute('/');
    expect(screen.getByText('No verified live observations yet')).toBeInTheDocument();
    expect(screen.getByText(/19 urban local bodies/)).toBeInTheDocument();
    expect(screen.queryByText('118.4')).not.toBeInTheDocument();
  });

  it('hides synthetic project unit links until the demo showcase is explicitly enabled', () => {
    renderAtRoute('/market-overview');
    expect(screen.queryByText(/Demo Unit/)).not.toBeInTheDocument();
  });

  it('keeps demo map pins opt-in', () => {
    renderAtRoute('/map');
    expect(screen.getByRole('button', { name: 'Show demo listings' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('shows Mumbai and wider MMR references by default and can switch to detailed Kurla places', async () => {
    const user = userEvent.setup();
    renderAtRoute('/map');
    expect(screen.getByText('Mumbai, Navi Mumbai & MMR Map')).toBeInTheDocument();
    expect(screen.getAllByText('Greater Mumbai').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Khalapur').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Nehru Nagar').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByPlaceholderText(/Search Mumbai, Navi Mumbai, project, PIN code/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Listing intent' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Property category' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Kurla Pilot' }));
    expect(screen.getByText('Kurla East & West Pilot Map')).toBeInTheDocument();
    expect(screen.getAllByText('Nehru Nagar').length).toBeGreaterThanOrEqual(1);
  });

  it('returns Kurla East, Kurla West, neighbourhoods, and projects when searching "Kurla"', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');
    const searchInput = screen.getByLabelText(
      'Search MMR places, Kurla localities, projects, listings, and routes'
    );
    await user.type(searchInput, 'Kurla');
    const listbox = screen.getByRole('listbox', { name: 'Search suggestions' });
    expect(within(listbox).getByText('Kurla East')).toBeInTheDocument();
    expect(within(listbox).getByText('Kurla West')).toBeInTheDocument();
    expect(within(listbox).getByText('Nehru Nagar')).toBeInTheDocument();
    expect(within(listbox).getByText('Equinox Business Park')).toBeInTheDocument();
  });

  it('finds MMR urban areas from the global search', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');
    await user.type(
      screen.getByLabelText('Search MMR places, Kurla localities, projects, listings, and routes'),
      'Thane'
    );
    const listbox = screen.getByRole('listbox', { name: 'Search suggestions' });
    expect(within(listbox).getByText('Thane')).toBeInTheDocument();
    expect(within(listbox).getByText(/market data may be unavailable/i)).toBeInTheDocument();
  });

  it('honestly shows Insufficient Data for Kurla East until CSV observations are approved or DEMO DATA toggled', async () => {
    const user = userEvent.setup();
    renderAtRoute('/localities/kurla-east');
    expect(screen.getByText(/Insufficient Residential data for Kurla East/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show DEMO DATA' }));
    expect(screen.getAllByText(/₹17,600\/sq ft/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('3.68%')).toBeInTheDocument();
  });

  it('supports Kurla East vs Kurla West historical comparison on Market Overview', async () => {
    const user = userEvent.setup();
    renderAtRoute('/market-overview');
    expect(screen.getAllByText('Insufficient Data').length).toBeGreaterThanOrEqual(1);

    await user.click(
      screen.getByRole('button', { name: 'Preview Segregated DEMO DATA' })
    );
    expect(screen.getAllByText(/₹17,600\/sq ft/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/₹21,150\/sq ft/i).length).toBeGreaterThanOrEqual(1);
  });

  it('does not stage fabricated observations from the CSV header template', async () => {
    const user = userEvent.setup();
    renderAtRoute('/admin');

    await user.click(screen.getByRole('button', { name: 'Insert CSV Header' }));
    expect((screen.getByLabelText(/CSV Content/) as HTMLTextAreaElement).value).toMatch(
      /^observation_date,/
    );
    await user.click(screen.getByRole('button', { name: 'Validate & Stage CSV' }));
    expect(screen.getByText('CSV import rejected')).toBeInTheDocument();
    expect(screen.getByText(/No pending observations in queue/i)).toBeInTheDocument();
  });

  it('filters marketplace listings and handles empty matches cleanly', async () => {
    const user = userEvent.setup();
    renderAtRoute('/marketplace');
    const searchInput = screen.getByLabelText('Search listings');
    await user.type(searchInput, 'NonexistentLocalityXYZ');
    expect(screen.getByText(/No listings match the current filters/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText(/Nehru Nagar Redevelopment Vicinity/i)).toBeInTheDocument();
  });

  it('updates Investment Calculator yields dynamically when inputs change', async () => {
    const user = userEvent.setup();
    renderAtRoute('/calculator');
    const rentInput = screen.getByLabelText('Expected Monthly Rent');
    await user.clear(rentInput);
    await user.type(rentInput, '50000');
    expect(screen.getByText('5.00%')).toBeInTheDocument();
  });

  it('renders 404 NotFoundPage on unknown routes', () => {
    renderAtRoute('/unknown-route-123');
    expect(screen.getByText(/Route not found \(404\)/i)).toBeInTheDocument();
  });
});
