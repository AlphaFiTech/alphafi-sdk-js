import { jest } from '@jest/globals';
import { Blockchain } from '../models/blockchain';

describe('Blockchain.getLatestPackageId', () => {
  const ORIGINAL = '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb';
  const LATEST = '0x276cc3060ce52f746c711627dcc72fb859d75f0f31f6a0ed4cfe0ff32c7fdacd';

  const withQuery = (impl: any) => {
    const blockchain = new Blockchain({ network: 'mainnet' });
    (blockchain.gqlClient as any).query = impl;
    return blockchain;
  };

  it('resolves the latest package address for an original id', async () => {
    const query = jest.fn<any>().mockResolvedValue({ data: { package: { address: LATEST } } });
    const blockchain = withQuery(query);
    await expect(blockchain.getLatestPackageId(ORIGINAL)).resolves.toBe(LATEST);
    expect((query.mock.calls[0][0] as any).variables).toEqual({ address: ORIGINAL });
  });

  it('caches the result within the max age', async () => {
    const query = jest.fn<any>().mockResolvedValue({ data: { package: { address: LATEST } } });
    const blockchain = withQuery(query);
    await blockchain.getLatestPackageId(ORIGINAL);
    await blockchain.getLatestPackageId(ORIGINAL);
    expect(query).toHaveBeenCalledTimes(1);
    await blockchain.getLatestPackageId(ORIGINAL, 0);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('throws when the package cannot be resolved', async () => {
    const blockchain = withQuery(jest.fn<any>().mockResolvedValue({ data: { package: null } }));
    await expect(blockchain.getLatestPackageId(ORIGINAL)).rejects.toThrow(
      'Could not resolve latest package',
    );
  });
});
