
using System;


namespace jumptest
{
   
    public interface INavMenuUserLogic : INavMenuLogic
    {
        // User-defined methods
    }

    public class NavMenuUserLogic : NavMenuLogic, INavMenuUserLogic
    {
        public NavMenuUserLogic()
        {
           
        }
        
    }
}

