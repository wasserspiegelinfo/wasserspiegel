# frozen_string_literal: true

RSpec.describe 'Wasserspiegel' do
  let(:summary_url) { 'https://api.wasserspiegel.info/api/v1/stations/rhein-mannheim/summary?period=P10D' }
  let(:observations) do
    [
      { timestamp: '2026-12-10T12:45:00Z', value: 155.0, unit: 'cm' },
      { timestamp: '2026-12-10T13:00:00Z', value: 156.5, unit: 'cm' },
      { timestamp: '2026-12-10T13:15:00Z', value: 158.0, unit: 'cm' }
    ]
  end
  let(:summary) do
    {
      station: {
        id: 'rhein-mannheim',
        name: 'MANNHEIM',
        water: 'RHEIN',
        location: { km: 424.733, latitude: 49.48394, longitude: 8.455165 },
        external_ids: [{ name: 'pegelonline', id: '57090802-c51a-4d09-8340-b4453cd0e1f5' }]
      },
      water_level: {
        station_id: 'rhein-mannheim',
        period: 'P10D',
        start: '2026-12-10T12:30:29Z',
        end: '2026-12-20T12:30:29Z',
        unit: 'cm',
        latest: { timestamp: '2026-12-20T12:00:00Z', value: 211.0, unit: 'cm' },
        trend: {
          p1d: { timestamp: '2026-12-20T12:00:00Z', value: -10.8125, unit: 'cm', start_at: '2026-12-19T00:00:00Z', end_at: '2026-12-20T00:00:00Z' },
          p3d: { timestamp: '2026-12-20T12:00:00Z', value: -28.8646, unit: 'cm', start_at: '2026-12-17T00:00:00Z', end_at: '2026-12-18T00:00:00Z' }
        },
        observations: observations
      }
    }
  end
  let(:custom_fields) { { 'station_id' => 'rhein-mannheim' } }
  let(:mocks) { { 'https://api.wasserspiegel.info/api/v1/stations/*/summary?period=P10D' => { json: summary } } }

  it_behaves_like 'a publishable recipe'

  def expect_station_screen(screen)
    expect(screen).to have_text('MANNHEIM')
    expect(screen).to have_text('RHEIN')
    expect(screen).to have_text('424.733')
    expect(screen).to have_text('211')
    expect(screen).to have_text('cm, current level')
    expect(screen).to have_text('cm, 1day change')
    expect(screen).to have_text('cm, 3day change')
    expect(screen).to have_no_overflow
    expect(screen).to have_no_problems
    expect(screen).to have_no_leaked_text
    expect(screen.evaluate('Highcharts.charts.filter(Boolean).length')).to eq(1)
    expect(screen.evaluate('Highcharts.charts.find(Boolean).series[0].points.length')).to eq(observations.length)
  end

  %w[og_plus v2].each do |device|
    it "renders station data on #{device}" do
      expect_station_screen(trmnl.render(device: device, mocks: mocks))
    end
  end

  %w[black-and-yellow dark white-and-red].each do |theme|
    it "renders station data with the #{theme} theme" do
      expect_station_screen(trmnl.render(device: 'og_plus', theme: theme, mocks: mocks))
    end
  end

  it 'renders station data in dark mode' do
    expect_station_screen(trmnl.render(device: 'v2', dark_mode: true, mocks: mocks))
  end

  it 'polls the configured station' do
    station_url = 'https://api.wasserspiegel.info/api/v1/stations/donau-ulm/summary?period=P10D'
    mocks = { station_url => { json: summary } }
    screen = trmnl.render(device: 'og_plus', mocks: mocks, custom_fields: { 'station_id' => 'donau-ulm' })

    expect(screen).to have_text('MANNHEIM')
    expect(screen).to have_a_mock_for_every_request
  end

  it 'renders the current level when trends are missing' do
    summary_without_trends = summary.merge(
      water_level: summary[:water_level].reject { |key, _| key == :trend }
    )
    mocks = { summary_url => { json: summary_without_trends } }
    screen = trmnl.render(device: 'og_plus', mocks: mocks)

    expect(screen).to have_text('211')
    expect(screen).to have_text('cm, current level')
    expect(screen).to have_no_leaked_text
    expect(screen).to have_no_problems
  end
end
