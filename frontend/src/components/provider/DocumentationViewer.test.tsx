import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DocumentationViewer } from './DocumentationViewer';
import type { ProviderDocumentation } from '../../services/providerTypes';

describe('DocumentationViewer - Base Servers and Canonical URLs', () => {
  const sampleDoc: ProviderDocumentation = {
    id: 'doc-1',
    apiId: '11',
    versionId: 'ver-1',
    source: 'OPENAPI_IMPORT',
    content: {
      openapi: '3.0.3',
      info: {
        title: '9Router LLM API',
        version: '1.0.0',
        description: 'Multi-model LLM API Gateway',
      },
      servers: [
        {
          url: 'https://mapi.tungdota.io.vn/api/gateway/11',
          description: 'Gateway API Hub',
        },
        {
          url: 'https://9router-aws.duwn.id.vn/v1',
          description: 'Máy chủ gốc (Upstream Origin)',
        },
      ],
      paths: {
        '/chat/completions': {
          post: {
            summary: 'Chat Completions tương thích OpenAI',
            responses: {
              '200': { description: 'Success' },
            },
          },
        },
        '/models': {
          get: {
            summary: 'Danh sách các mô hình AI',
            responses: {
              '200': { description: 'Success' },
            },
          },
        },
      },
    },
  };

  it('hides upstream origin server by default and displays Gateway server prominently', () => {
    render(<DocumentationViewer doc={sampleDoc} apiName="9Router LLM API" apiId="11" />);

    // Gateway server is visible
    expect(screen.getByText('https://mapi.tungdota.io.vn/api/gateway/11')).toBeDefined();
    expect(screen.getByText('Gateway API Hub')).toBeDefined();

    // Upstream server is hidden by default
    expect(screen.queryByText('https://9router-aws.duwn.id.vn/v1')).toBeNull();
    expect(screen.getByText(/Máy chủ gốc \(Upstream Origin\) đang được ẩn/)).toBeDefined();
  });

  it('toggles upstream origin visibility when toggle button is clicked', () => {
    render(<DocumentationViewer doc={sampleDoc} apiName="9Router LLM API" apiId="11" />);

    // Click toggle button to show upstream server
    const toggleBtns = screen.getAllByRole('button', { name: /Hiện máy chủ gốc/i });
    fireEvent.click(toggleBtns[0]);

    // Upstream server is now visible
    expect(screen.getByText('https://9router-aws.duwn.id.vn/v1')).toBeDefined();

    // Click toggle button to hide upstream server again
    const hideBtns = screen.getAllByRole('button', { name: /Ẩn máy chủ gốc/i });
    fireEvent.click(hideBtns[0]);

    // Upstream server is hidden again
    expect(screen.queryByText('https://9router-aws.duwn.id.vn/v1')).toBeNull();
  });

  it('renders canonical full Gateway URL for each API endpoint in Overview tab', () => {
    render(<DocumentationViewer doc={sampleDoc} apiName="9Router LLM API" apiId="11" />);

    // Overview section renders canonical Gateway URLs for both endpoints
    expect(screen.getByText('https://mapi.tungdota.io.vn/api/gateway/11/chat/completions')).toBeDefined();
    expect(screen.getByText('https://mapi.tungdota.io.vn/api/gateway/11/models')).toBeDefined();

    // Has copy buttons
    const copyButtons = screen.getAllByRole('button', { name: /Sao chép URL/i });
    expect(copyButtons.length).toBeGreaterThanOrEqual(2);
  });

  it('renders canonical full Gateway URL in Endpoints tab', () => {
    render(<DocumentationViewer doc={sampleDoc} apiName="9Router LLM API" apiId="11" />);

    // Switch to Endpoints section
    const endpointsNavBtn = screen.getByRole('button', { name: /3\. Tuyến đường \(Endpoints\)/i });
    fireEvent.click(endpointsNavBtn);

    // Canonical Gateway URLs are present in Endpoints tab
    expect(screen.getByText('https://mapi.tungdota.io.vn/api/gateway/11/chat/completions')).toBeDefined();
    expect(screen.getByText('https://mapi.tungdota.io.vn/api/gateway/11/models')).toBeDefined();

    // Endpoint paths are also displayed
    expect(screen.getByText('/chat/completions')).toBeDefined();
    expect(screen.getByText('/models')).toBeDefined();
  });

  it('allows copying full URL to clipboard', () => {
    render(<DocumentationViewer doc={sampleDoc} apiName="9Router LLM API" apiId="11" />);

    const copyButtons = screen.getAllByRole('button', { name: /Sao chép URL/i });
    fireEvent.click(copyButtons[0]);

    // Should indicate copied
    expect(screen.getAllByText('Đã sao chép').length).toBeGreaterThan(0);
  });
});
