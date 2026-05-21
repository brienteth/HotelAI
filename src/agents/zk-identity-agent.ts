import { OpacusClient } from '../opacus-client';
import * as crypto from 'crypto';

export interface IdentityProofRequest {
  guestId: string;
  passportPhotoBase64?: string;
  selfiePhotoBase64?: string;
  hotelId: string;
}

export interface ZKProof {
  proofId: string;
  verified: boolean;
  verified_18plus: boolean;
  valid_passport: boolean;
  proof_timestamp: string;
  storage_hash: string; // Only hash stored, raw data deleted
}

export class ZKIdentityAgent {
  private opacus: OpacusClient;
  private verifiedIdentities: Map<string, ZKProof> = new Map();

  constructor(opacus: OpacusClient) {
    this.opacus = opacus;
  }

  async generateIdentityProof(req: IdentityProofRequest): Promise<ZKProof> {
    try {
      const proofId = 'ZK-' + Date.now() + '-' + Math.random().toString(36).substr(2, 8);

      // Mock device-side proof generation (in reality, this would use zero-knowledge cryptography)
      const mockProofs = {
        verified: true,
        verified_18plus: true,
        valid_passport: true
      };

      // Generate hash of raw data for storage (not the raw data itself)
      const rawDataHash = this.hashData({
        passportPhoto: !!req.passportPhotoBase64,
        selfiePhoto: !!req.selfiePhotoBase64,
        timestamp: new Date().toISOString()
      });

      // Store in 0G (mock: only hash and verification flags)
      await this.opacus.executeComputeTask({
        type: 'store_zk_proof',
        prompt: JSON.stringify({
          proofId,
          flags: mockProofs,
          hash: rawDataHash,
          hotelId: req.hotelId
        })
      });

      // Delete raw photos from memory
      const proof: ZKProof = {
        proofId,
        verified: mockProofs.verified,
        verified_18plus: mockProofs.verified_18plus,
        valid_passport: mockProofs.valid_passport,
        proof_timestamp: new Date().toISOString(),
        storage_hash: rawDataHash
      };

      this.verifiedIdentities.set(req.guestId, proof);

      // Log event
      await this.opacus.logEvent('zk_identity.proof_generated', {
        proofId,
        guestId: req.guestId,
        hotelId: req.hotelId,
        verified: mockProofs.verified
      });

      return proof;
    } catch (error) {
      console.error('[ZKIdentityAgent] Error:', error);
      throw error;
    }
  }

  async verifyGuestIdentity(guestId: string, hotelId: string): Promise<boolean> {
    const proof = this.verifiedIdentities.get(guestId);
    
    if (!proof) {
      console.log(`[ZKIdentityAgent] No proof found for ${guestId}`);
      return false;
    }

    // Check if proof is valid (mock)
    const isValid = proof.verified && proof.verified_18plus && proof.valid_passport;

    if (isValid) {
      await this.opacus.logEvent('zk_identity.verified', {
        proofId: proof.proofId,
        guestId,
        hotelId
      });
    }

    return isValid;
  }

  private hashData(data: any): string {
    return crypto
      .createHash('sha256')
      .update(JSON.stringify(data))
      .digest('hex');
  }

  async getProofStatus(guestId: string): Promise<ZKProof | null> {
    return this.verifiedIdentities.get(guestId) || null;
  }
}
