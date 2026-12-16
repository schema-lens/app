import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import ipaddr from 'ipaddr.js';
import { PublicSystemSettings } from '../models/system-settings.model';

const HOST_LABEL = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const LOCAL_RANGES = ['unspecified', 'multicast', 'linkLocal', 'loopback', 'private', 'uniqueLocal', 'deprecatedSiteLocal'];
const HOSTNAME_DNS_LIMIT = 253;

export const hostValidator = ({ hostValidation, ipVersion }: PublicSystemSettings): ValidatorFn =>
  ({ value }: AbstractControl<string>): ValidationErrors | null => {
    if (!value) {
      return null;
    }

    const ipv4 = ipaddr.IPv4.isValidFourPartDecimal(value);
    const ipv6 = !value.includes('%')
      && ipaddr.IPv6.isValid(value)
      && (!value.includes('.') || ipaddr.IPv4.isValidFourPartDecimal(value.slice(value.lastIndexOf(':') + 1)));

    if (!ipv4 && !ipv6) {
      const hostname = hostValidation === 'FULL'
        && value.length <= HOSTNAME_DNS_LIMIT
        && !/^[0-9.]+$/.test(value)
        && value.split('.').every(label => HOST_LABEL.test(label));

      return hostname ? null : { host: hostValidation === 'FULL' ? 'INVALID' : 'IP_REQUIRED' };
    }

    // preserve IPv4-compatible IPv6 literals that ipaddr.js otherwise maps to IPv4
    const address = ipaddr.process(value.replace(/^::(?=\d+\.)/, '0::'));
    if (ipVersion !== 'BOTH' && address.kind().toUpperCase() !== ipVersion) {
      return { host: ipVersion };
    }

    return hostValidation === 'NON_LOCAL_IP' && LOCAL_RANGES.includes(address.range()) ? { host: 'ILLEGAL' } : null;
  };
