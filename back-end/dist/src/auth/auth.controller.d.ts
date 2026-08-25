import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    googleAuth(req: Request): Promise<void>;
    googleAuthRedirect(req: Request, res: Response): Promise<void>;
    getSession(req: Request): Promise<{
        user: Express.User | undefined;
    }>;
    logout(req: Request, res: Response): Promise<void>;
}
