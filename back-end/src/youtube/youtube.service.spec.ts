import { Test, type TestingModule } from '@nestjs/testing';
import { YoutubeService } from './youtube.service';
import { PrismaService } from '../prisma.service';

describe('YoutubeService', () => {
  let service: YoutubeService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        YoutubeService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<YoutubeService>(YoutubeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
