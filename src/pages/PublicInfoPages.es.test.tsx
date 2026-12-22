import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '../test/render';
import { HowItWorksPage } from './HowItWorksPage';
import { FaqPage } from './FaqPage';

afterEach(() => {
  document.title = '';
});

describe('public information pages in Spanish (#438)', () => {
  it('renders How it works translated, including the callout, links and the patients plural', () => {
    render(<HowItWorksPage />, { locale: 'es', route: '/how-it-works' });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Cómo funciona DocForum' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'El flujo' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Crear una cuenta' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('complementary', { name: 'Este sitio es una vista previa pública' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/2 pacientes que compitan por el mismo espacio nunca podrán ganar ambos/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Crea una cuenta' })).toHaveAttribute('href', '/signup');
    expect(screen.getByRole('link', { name: 'inicia sesión' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'hoja de ruta del proyecto' })).toHaveAttribute(
      'href',
      'https://github.com/DocForum/docforum-web/blob/main/ROADMAP.md',
    );
    expect(document.title).toBe('Cómo funciona — DocForum');
  });

  it('renders the FAQ translated, including rich-text links and the hours plural', () => {
    render(<FaqPage />, { locale: 'es', route: '/faq' });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Preguntas frecuentes' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: '¿Qué es DocForum?' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/disponible durante 24 horas una vez lista/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'El flujo completo se describe paso a paso aquí' }),
    ).toHaveAttribute('href', '/how-it-works');
    expect(screen.getByRole('link', { name: 'página de privacidad' })).toHaveAttribute(
      'href',
      '/privacy',
    );
    expect(screen.getByRole('link', { name: 'Regístrate' })).toHaveAttribute('href', '/signup');
    expect(document.title).toBe('Preguntas frecuentes — DocForum');
  });

  it('keeps rendering the English source when the locale is English', () => {
    render(<FaqPage />, { locale: 'en', route: '/faq' });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Frequently asked questions' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/available for 24 hours once ready/)).toBeInTheDocument();
  });
});
