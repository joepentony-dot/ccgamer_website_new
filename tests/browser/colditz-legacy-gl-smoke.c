#include <SDL2/SDL.h>
#include <GL/gl.h>
#include <stdio.h>
int main() {
 if(SDL_Init(SDL_INIT_VIDEO)!=0){printf("SDL init %s\n",SDL_GetError());return 1;}
 SDL_Window* window=SDL_CreateWindow("Generic legacy GL test",SDL_WINDOWPOS_UNDEFINED,SDL_WINDOWPOS_UNDEFINED,320,240,SDL_WINDOW_OPENGL);
 if(!window){printf("window %s\n",SDL_GetError());return 1;}
 SDL_GLContext gl=SDL_GL_CreateContext(window);
 if(!gl){printf("context %s\n",SDL_GetError());return 1;}
 printf("context ready, begin proc=%p\n",SDL_GL_GetProcAddress("glBegin"));
 glClearColor(0,0,0,1);glClear(GL_COLOR_BUFFER_BIT);
 glMatrixMode(GL_PROJECTION);glLoadIdentity();glOrtho(-1,1,-1,1,-1,1);
 glMatrixMode(GL_MODELVIEW);glLoadIdentity();
 glBegin(GL_TRIANGLES);
 glColor3f(1,0,0);glVertex2f(-.6f,-.6f);
 glColor3f(0,1,0);glVertex2f(.6f,-.6f);
 glColor3f(0,0,1);glVertex2f(0,.6f);glEnd();
 printf("Legacy immediate mode error=%d\n",glGetError());SDL_GL_SwapWindow(window);
 return 0;
}
