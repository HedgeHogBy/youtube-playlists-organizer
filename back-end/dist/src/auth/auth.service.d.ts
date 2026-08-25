import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
export declare class AuthService {
    private readonly prisma;
    private readonly jwtService;
    constructor(prisma: PrismaService, jwtService: JwtService);
    validateGoogleUser(profile: any, accessToken: string, refreshToken: string): Promise<{
        id: string;
        email: string | null;
        channelId: string | null;
        googleId: string;
        name: string | null;
        profilePicture: string | null;
        channelName: string | null;
        accessToken: string | null;
        refreshToken: string | null;
        tokenExpiry: Date | null;
        createdAt: Date;
        updatedAt: Date;
    }>;
    login(user: any): {
        accessToken: string;
    };
    logout(userId: string): Promise<void>;
}
